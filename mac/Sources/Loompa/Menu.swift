import AppKit

/// The menu-bar item: an eye (open while watching, crossed out while paused or not connected) and
/// a plain NSMenu, rebuilt each time it opens.
@MainActor
final class MenuController: NSObject, NSMenuDelegate {
    private let watcher = Watcher.shared
    private let statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private let menu = NSMenu()
    private var handlers: [Int: () -> Void] = [:]

    override init() {
        super.init()
        menu.delegate = self
        menu.autoenablesItems = false
        statusItem.menu = menu
        statusItem.button?.setAccessibilityLabel("Loompa")
        watcher.onChange = { [weak self] in self?.updateIcon() }
        updateIcon()
    }

    /// The glyph from the app icon; its wrapper pulls down while a screenshot is taken, it is
    /// dimmed while paused or not connected, and a warning sign replaces it on trouble.
    private func updateIcon() {
        guard let button = statusItem.button else { return }
        let trouble = watcher.connected && !watcher.isPaused && (watcher.lastError != nil || !watcher.hasScreenAccess)
        if trouble {
            let warning = NSImage(systemSymbolName: "exclamationmark.triangle", accessibilityDescription: "Loompa needs attention")
            warning?.isTemplate = true
            button.image = warning
        } else {
            button.image = watcher.busy ? MenuIcon.busy : MenuIcon.normal
        }
        // Dimmed only while paused: a dimmed icon is easy to miss, and a Mac that isn't connected
        // yet is exactly when you need to find it.
        button.appearsDisabled = watcher.connected && watcher.isPaused
    }

    // MARK: NSMenuDelegate

    func menuNeedsUpdate(_ menu: NSMenu) { rebuild() }

    /// Opens the menu from outside the menu bar (the app opened again from Finder or the Dock):
    /// under the icon when it is showing, else at the pointer, since a crowded menu bar or the
    /// notch can hide it.
    func showMenu() {
        if let button = statusItem.button, let window = button.window,
           window.occlusionState.contains(.visible), NSScreen.screens.contains(where: { $0.frame.intersects(window.frame) }) {
            button.performClick(nil)
        } else {
            rebuild()
            menu.popUp(positioning: nil, at: NSEvent.mouseLocation, in: nil)
        }
    }

    private func rebuild() {
        menu.removeAllItems()
        handlers.removeAll()

        menu.addItem(info(headline(), bold: true))
        if let who = Settings.connectedAs, watcher.connected {
            let host = Settings.server.flatMap { URL(string: $0)?.host } ?? ""
            menu.addItem(info("\(who) · \(host)"))
        }
        menu.addItem(info(activity()))
        if watcher.waiting > 0 { menu.addItem(info("\(watcher.waiting) waiting to send")) }
        if let error = watcher.lastError { menu.addItem(info(error, color: .systemRed)) }

        menu.addItem(.separator())
        if !watcher.hasScreenAccess {
            add("Allow Screen Recording…", symbol: "lock.shield") { [watcher] in watcher.requestScreenAccess() }
        }
        if watcher.connected {
            if watcher.isPaused {
                add("Resume", symbol: "play.fill") { [watcher] in watcher.resume() }
            } else {
                add("Pause for an Hour", symbol: "pause") { [watcher] in watcher.pause(for: 3600) }
                add("Pause", symbol: "pause.fill") { [watcher] in watcher.pause(for: nil) }
            }
            let now = add("Take a Screenshot Now", symbol: "camera.viewfinder") { [watcher] in watcher.capture() }
            now.isEnabled = watcher.hasScreenAccess && !watcher.busy
        }

        let every = NSMenuItem(title: "Every \(Self.minutes(Settings.intervalMinutes))", action: nil, keyEquivalent: "")
        every.image = NSImage(systemSymbolName: "timer", accessibilityDescription: nil)
        let sub = NSMenu()
        for m in Settings.intervals {
            let item = add(Self.minutes(m), to: sub) { [watcher] in watcher.setInterval(m) }
            item.state = m == Settings.intervalMinutes ? .on : .off
        }
        every.submenu = sub
        menu.addItem(every)

        menu.addItem(.separator())
        if watcher.connected {
            if let server = Settings.server, let url = URL(string: server) {
                add("Open Loompa", symbol: "safari") { NSWorkspace.shared.open(url) }
            }
            add("Disconnect…", symbol: "xmark.circle") { [weak self] in self?.confirmDisconnect() }
        } else {
            add("Connect to Server…", symbol: "link") { [weak self] in self?.showConnect() }
        }
        let login = add("Open at Login") { [watcher] in watcher.setOpensAtLogin(!watcher.opensAtLogin) }
        login.state = watcher.opensAtLogin ? .on : .off

        menu.addItem(.separator())
        menu.addItem(info(Self.version))
        let quit = NSMenuItem(title: "Quit Loompa", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        menu.addItem(quit)
    }

    private func headline() -> String {
        if !watcher.connected { return "Not connected" }
        if Settings.paused { return "Paused" }
        if let until = Settings.pausedUntil, until > Date() {
            return "Paused until \(until.formatted(date: .omitted, time: .shortened))"
        }
        if !watcher.hasScreenAccess { return "Needs Screen Recording permission" }
        return "Watching every \(Self.minutes(Settings.intervalMinutes))"
    }

    private func activity() -> String {
        if watcher.busy { return "Taking a screenshot…" }
        var parts: [String] = []
        if let t = watcher.lastCapture { parts.append("Last screenshot \(Self.ago(t))") }
        else { parts.append("No screenshot yet") }
        if let skip = watcher.lastSkip, watcher.connected, !watcher.isPaused { parts.append("now skipping: \(skip.lowercased())") }
        return parts.joined(separator: ", ")
    }

    // MARK: dialogs

    func showConnect() {
        guard let (server, token) = Dialogs.askConnect(server: Settings.server ?? Settings.defaultServer) else { return }
        Task {
            do {
                try await watcher.connect(server: server, token: token)
            } catch {
                Dialogs.info("Couldn't connect", error.localizedDescription)
            }
        }
    }

    private func confirmDisconnect() {
        let waiting = watcher.waiting
        let extra = waiting > 0 ? " The \(waiting) screenshot\(waiting == 1 ? "" : "s") not yet sent will be deleted." : ""
        guard Dialogs.confirm("Disconnect this Mac?", "Loompa stops taking screenshots until you connect it again.\(extra)", button: "Disconnect") else { return }
        Task { await watcher.disconnect() }
    }

    // MARK: helpers

    private static let version: String = {
        let info = Bundle.main.infoDictionary ?? [:]
        let number = info["CFBundleShortVersionString"] as? String ?? "?"
        let commit = info["LoompaCommit"] as? String ?? ""
        return "Loompa \(number)" + (commit.isEmpty ? "" : " (\(commit))")
    }()

    static func minutes(_ m: Int) -> String { m == 1 ? "minute" : "\(m) minutes" }

    static func ago(_ date: Date) -> String {
        if Date().timeIntervalSince(date) < 60 { return "just now" }
        let f = RelativeDateTimeFormatter()
        f.unitsStyle = .full
        return f.localizedString(for: date, relativeTo: Date())
    }

    private func info(_ title: String, bold: Bool = false, color: NSColor = .secondaryLabelColor) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.attributedTitle = NSAttributedString(string: title, attributes: [
            .font: bold ? NSFont.boldSystemFont(ofSize: NSFont.systemFontSize) : NSFont.menuFont(ofSize: 0),
            .foregroundColor: bold ? NSColor.labelColor : color,
        ])
        item.isEnabled = false
        return item
    }

    @discardableResult
    private func add(_ title: String, symbol: String? = nil, to target: NSMenu? = nil, _ action: @escaping () -> Void) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: #selector(run(_:)), keyEquivalent: "")
        item.target = self
        item.tag = handlers.count + 1
        handlers[item.tag] = action
        if let symbol { item.image = NSImage(systemSymbolName: symbol, accessibilityDescription: nil) }
        (target ?? menu).addItem(item)
        return item
    }

    @objc private func run(_ sender: NSMenuItem) { handlers[sender.tag]?() }
}

@MainActor
enum Dialogs {
    static func info(_ title: String, _ text: String) {
        NSApp.activate()
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = text
        alert.runModal()
    }

    static func confirm(_ title: String, _ text: String, button: String) -> Bool {
        NSApp.activate()
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = text
        alert.addButton(withTitle: button)
        alert.addButton(withTitle: "Cancel")
        return alert.runModal() == .alertFirstButtonReturn
    }

    /// Server address and device token, typed or pasted. (The web app's "Connect a Mac" button
    /// does the same through a loompa:// link.)
    static func askConnect(server: String) -> (String, String)? {
        NSApp.activate()
        let alert = NSAlert()
        alert.messageText = "Connect to Loompa"
        alert.informativeText = "In Loompa on the web, choose Connect a Mac: it opens this app and connects it. Or paste the server address and the device token here."
        let serverField = NSTextField(string: server)
        serverField.placeholderString = Settings.defaultServer
        let tokenField = NSTextField(string: "") // not secure: a password field brings up password-manager autofill
        tokenField.placeholderString = "Device token (lmp_…)"
        for f in [serverField, tokenField] { f.translatesAutoresizingMaskIntoConstraints = false; f.widthAnchor.constraint(equalToConstant: 300).isActive = true }
        let stack = NSStackView(views: [serverField, tokenField])
        stack.orientation = .vertical
        stack.spacing = 8
        stack.frame = NSRect(x: 0, y: 0, width: 300, height: 56)
        alert.accessoryView = stack
        alert.addButton(withTitle: "Connect")
        alert.addButton(withTitle: "Cancel")
        alert.window.initialFirstResponder = tokenField
        guard alert.runModal() == .alertFirstButtonReturn else { return nil }
        let s = serverField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        let t = tokenField.stringValue.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !s.isEmpty, !t.isEmpty else { return nil }
        return (s, t)
    }
}

/// Resources/MenuIcon*Template*.png, made by design/make-icons.swift.
@MainActor
enum MenuIcon {
    static let normal = load("MenuIconTemplate")
    static let busy = load("MenuIconBusyTemplate")

    private static func load(_ name: String) -> NSImage {
        let image = Bundle.main.image(forResource: name)
            ?? NSImage(systemSymbolName: "square.grid.2x2", accessibilityDescription: nil)!
        image.size = NSSize(width: 18, height: 18)
        image.isTemplate = true
        image.accessibilityDescription = "Loompa"
        return image
    }
}
