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
            let host = URL(string: Settings.server)?.host ?? Settings.server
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
            if let url = URL(string: Settings.server.trimmingCharacters(in: CharacterSet(charactersIn: "/")) + "/app") {
                add("Open Loompa", symbol: "safari") { NSWorkspace.shared.open(url) }
            }
            add("Disconnect…", symbol: "xmark.circle") { [weak self] in self?.confirmDisconnect() }
        } else {
            add("Connect to Loompa…", symbol: "link") { [weak self] in self?.showConnect() }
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

    /// Asks for a code until one works or the person cancels. After a failure the dialog comes
    /// back with what went wrong and what they typed.
    func showConnect(typed: String? = nil, problem: String? = nil) {
        guard let entered = Dialogs.askCode(prefill: typed ?? Dialogs.codeOnClipboard(), problem: problem) else { return }
        guard let code = Dialogs.code(in: entered) else {
            showConnect(typed: entered, problem: "That doesn't look like a Loompa code. It starts with lmp_.")
            return
        }
        Task {
            do {
                try await watcher.connect(server: Settings.server, token: code)
                Dialogs.info("Loompa is connected", "A screenshot is taken every \(Settings.intervalMinutes) minutes while you're at the Mac. Pause it any time from the menu bar.")
            } catch {
                showConnect(typed: entered, problem: Watcher.explain(error))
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

    /// The one-field Connect dialog. Returns what was typed (trimmed), or nil for Cancel.
    static func askCode(prefill: String?, problem: String?) -> String? {
        NSApp.activate()
        let alert = NSAlert()
        alert.messageText = "Connect to Loompa"
        let site = (URL(string: Settings.server)?.host ?? Settings.server) + "/app"
        var text = "Open \(site), choose Connect a Mac, then paste your code here."
        if let problem { text = problem + "\n\n" + text }
        if Settings.serverOverridden { text += "\n\nServer: \(Settings.server)" }
        alert.informativeText = text
        if problem != nil { alert.alertStyle = .warning }
        let field = NSTextField(string: prefill ?? "")
        field.placeholderString = "Paste your code"
        field.frame = NSRect(x: 0, y: 0, width: 300, height: 24)
        alert.accessoryView = field
        alert.addButton(withTitle: "Connect")
        alert.addButton(withTitle: "Cancel")
        alert.window.initialFirstResponder = field
        guard alert.runModal() == .alertFirstButtonReturn else { return nil }
        return field.stringValue.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty
    }

    /// The `lmp_…` code in pasted text: the code alone, "Your code: lmp_…", or a whole
    /// loompa://pair link (only its code is used; the server stays as it is).
    static func code(in text: String) -> String? {
        guard let r = text.range(of: #"lmp_[A-Za-z0-9_-]{16,}"#, options: .regularExpression) else { return nil }
        return String(text[r])
    }

    /// A code already on the clipboard, to fill the field with. Only read when the person has
    /// set Loompa to "Always Allow" pasting: otherwise reading it makes macOS (15.4+) ask, which
    /// is worse than pressing ⌘V.
    static func codeOnClipboard() -> String? {
        let board = NSPasteboard.general
        if #available(macOS 15.4, *), board.accessBehavior != .alwaysAllow { return nil }
        guard let text = board.string(forType: .string) else { return nil }
        return code(in: text)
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
