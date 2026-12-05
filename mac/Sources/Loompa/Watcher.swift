import AppKit
import ServiceManagement

/// The loop: every few minutes, if someone is at the Mac and it isn't paused, take a screenshot of
/// each display, queue it, and send the queue to the server.
@MainActor
final class Watcher {
    static let shared = Watcher()

    let uploader = Uploader(dir: Settings.queueDir)
    private(set) var lastCapture: Date?
    private(set) var lastSent: Date?
    /// Why the last scheduled turn took nothing ("Away", "Screen locked"…), until one is taken.
    private(set) var lastSkip: String?
    private(set) var lastError: String?
    private(set) var waiting = 0
    private(set) var busy = false
    /// The menu redraws its icon on this.
    var onChange: (() -> Void)?

    private var timer: Timer?
    private var retry: Timer?
    private var screensAsleep = false

    var connected: Bool { Settings.token != nil }
    var hasScreenAccess: Bool { CGPreflightScreenCaptureAccess() }
    var isPaused: Bool {
        if Settings.paused { return true }
        if let until = Settings.pausedUntil, until > Date() { return true }
        return false
    }

    func start() {
        let center = NSWorkspace.shared.notificationCenter
        let observe: (Notification.Name, @escaping @MainActor () -> Void) -> Void = { name, action in
            center.addObserver(forName: name, object: nil, queue: .main) { _ in MainActor.assumeIsolated { action() } }
        }
        observe(NSWorkspace.screensDidSleepNotification) { [weak self] in self?.screensAsleep = true }
        observe(NSWorkspace.screensDidWakeNotification) { [weak self] in self?.screensAsleep = false; self?.drain() }
        observe(NSWorkspace.didWakeNotification) { [weak self] in self?.drain() }
        if let app = NSWorkspace.shared.frontmostApplication, app.processIdentifier != getpid() { FrontApp.lastOther = FrontApp(app) }
        center.addObserver(forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main) { note in
            guard let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication,
                  app.processIdentifier != getpid() else { return }
            let front = FrontApp(app)
            MainActor.assumeIsolated { FrontApp.lastOther = front }
        }
        reschedule()
        log.info("started: every \(Settings.intervalSeconds)s, connected \(self.connected), screen access \(self.hasScreenAccess)")
        drain()
    }

    func reschedule() {
        timer?.invalidate()
        let interval = TimeInterval(Settings.intervalSeconds)
        let t = Timer(timeInterval: interval, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated { self?.tick() }
        }
        t.tolerance = min(15, interval / 10)
        RunLoop.main.add(t, forMode: .common)
        timer = t
        changed()
    }

    private func tick() {
        if let until = Settings.pausedUntil, until <= Date() { Settings.pausedUntil = nil }
        if let reason = skipReason() {
            if reason != lastSkip { log.info("skipped: \(reason, privacy: .public)") }
            lastSkip = reason
            changed()
            drain() // whatever is still waiting
            return
        }
        capture()
    }

    /// Why a scheduled screenshot would not be taken now, or nil to take it.
    func skipReason() -> String? {
        if !connected { return "Not connected" }
        if isPaused { return "Paused" }
        if !hasScreenAccess { return "No Screen Recording permission" }
        if screensAsleep { return "Display asleep" }
        if Presence.screenLocked { return "Screen locked" }
        if Presence.idleSeconds > TimeInterval(Settings.idleMinutes * 60) { return "Away from the Mac" }
        return nil
    }

    /// The menu's Take Screenshot, or ⌃⌥⌘L: works while paused too (it is asked for), and the
    /// screens flash like a camera.
    func takeNow() {
        guard connected else { NSSound.beep(); return }
        guard hasScreenAccess else { requestScreenAccess(); return }
        guard !busy else { return }
        // Flash at once, not when the capture returns (up to a second later). Loompa's own windows
        // are left out of every screenshot, so the flash is never in it.
        Flash.show()
        capture(manual: true)
    }

    func capture(manual: Bool = false) {
        guard !busy else { return }
        busy = true
        changed()
        let front = FrontApp.current()
        let excluded = Settings.excludedBundles, maxEdge = Settings.maxEdge
        Task {
            do {
                let shots = try await Capturer.captureAll(front: front, excluded: excluded, maxEdge: maxEdge)
                for shot in shots { try await uploader.enqueue(shot) }
                lastCapture = Date()
                lastSkip = nil
                log.info("captured\(manual ? " (manual)" : "", privacy: .public) \(shots.count) display(s), \(shots.map(\.jpeg.count).reduce(0, +)) bytes, front \(front?.bundle ?? "-", privacy: .public)")
            } catch {
                lastError = "Screenshot failed: \(error.localizedDescription)"
                log.error("capture failed: \(error.localizedDescription, privacy: .public)")
            }
            busy = false
            await send()
        }
    }

    func drain() { Task { await send() } }

    private func send() async {
        defer { changed() }
        waiting = await uploader.count
        guard let token = Settings.token, waiting > 0 else { return }
        let server = Settings.server
        do {
            let n = try await uploader.drain(server: server, token: token)
            if n > 0 {
                lastSent = Date()
                log.info("sent \(n)")
            }
            if lastError?.hasPrefix("Couldn't send") == true { lastError = nil }
        } catch UploadError.unauthorized {
            log.error("server refused the token: disconnecting")
            await disconnect()
            lastError = UploadError.unauthorized.errorDescription
        } catch {
            lastError = "Couldn't send: \(error.localizedDescription)"
            log.error("send failed: \(error.localizedDescription, privacy: .public)")
            retryLater()
        }
        waiting = await uploader.count
    }

    /// Offline or the server is down: try again in a minute rather than at the next screenshot.
    private func retryLater() {
        retry?.invalidate()
        let t = Timer(timeInterval: 60, repeats: false) { [weak self] _ in MainActor.assumeIsolated { self?.drain() } }
        RunLoop.main.add(t, forMode: .common)
        retry = t
    }

    // MARK: settings the menu changes

    func setInterval(_ seconds: Int) {
        Settings.intervalSeconds = seconds
        reschedule()
    }

    func pause(for duration: TimeInterval?) {
        if let duration {
            Settings.pausedUntil = Date().addingTimeInterval(duration)
        } else {
            Settings.paused = true
        }
        changed()
    }

    func resume() {
        Settings.paused = false
        Settings.pausedUntil = nil
        lastSkip = nil
        changed()
    }

    func requestScreenAccess() {
        if !CGRequestScreenCaptureAccess(),
           let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture") {
            NSWorkspace.shared.open(url)
        }
    }

    var opensAtLogin: Bool { SMAppService.mainApp.status == .enabled }

    func setOpensAtLogin(_ on: Bool) {
        do {
            if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() }
        } catch {
            lastError = "Open at Login: \(error.localizedDescription)"
        }
        changed()
    }

    // MARK: connecting

    /// Checks the token with the server, then keeps it.
    func connect(server: String, token: String) async throws {
        let who = try await API(server: server, token: token).whoAmI()
        if Settings.server != server || Settings.token != token { await uploader.clear() }
        Settings.server = server
        Settings.token = token
        Settings.connectedAs = who.email.nilIfEmpty ?? who.name
        lastError = nil
        lastSkip = nil
        log.info("connected to \(server, privacy: .public) as \(Settings.connectedAs ?? "?", privacy: .public)")
        if !hasScreenAccess { requestScreenAccess() }
        // Open at Login, once, on the first connect: it is meant to run all day. (The menu no
        // longer has the switch; System Settings → General → Login Items turns it off.)
        if !UserDefaults.standard.bool(forKey: "loginItemSet") {
            UserDefaults.standard.set(true, forKey: "loginItemSet")
            setOpensAtLogin(true)
        }
        changed()
        drain()
    }

    /// Forgets the token and throws away what was waiting to go to that account.
    func disconnect() async {
        Settings.token = nil
        Settings.connectedAs = nil
        await uploader.clear()
        waiting = 0
        changed()
    }

    /// What went wrong connecting, in plain words.
    static func explain(_ error: Error) -> String {
        switch error {
        case UploadError.unauthorized: "That code didn't work. Make a new one in Loompa on the web."
        case is URLError: "Can't reach Loompa. Check your internet connection."
        default: error.localizedDescription
        }
    }

    func handle(url: URL) {
        guard url.scheme == "loompa" else { return }
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let q = { (name: String) in items.first { $0.name == name }?.value }
        switch url.host {
        case "pair":
            guard let server = q("server"), let token = q("token") else { return }
            // Any web page can open a loompa:// link: never send screenshots somewhere new
            // without the person at the Mac saying so.
            let host = URL(string: server)?.host ?? server
            guard Dialogs.confirm("Send screenshots to \(host)?",
                                  "Loompa will take a screenshot of your screens every \(Settings.intervalText) while you're at the Mac and send it to \(server). Only connect if you just chose Connect a Mac on that site.",
                                  button: "Connect") else { return }
            Task {
                do {
                    try await connect(server: server, token: token)
                    Dialogs.info("Loompa is connected", "Signed in as \(Settings.connectedAs ?? "you") on \(URL(string: server)?.host ?? server). A screenshot is taken every \(Settings.intervalText) while you're at the Mac.")
                } catch {
                    Dialogs.info("Couldn't connect Loompa", Watcher.explain(error))
                }
            }
        case "capture" where Settings.testHooks:
            takeNow()
        default:
            log.info("ignored url \(url.host ?? "", privacy: .public)")
        }
    }

    private func changed() { onChange?() }
}
