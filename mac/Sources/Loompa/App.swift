import AppKit
import os

let log = Logger(subsystem: "io.bagels.loompa", category: "app")

@main
enum Main {
    @MainActor static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.accessory) // menu-bar only (LSUIElement in the bundle says the same)
        app.run()
    }
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    private var menu: MenuController?
    private var openedWithURL = false

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.mainMenu = Self.editMenu()
        menu = MenuController()
        Watcher.shared.start()
        Hotkey.action = { Watcher.shared.takeNow() }
        Hotkey.register()
        // Not connected yet: say so rather than sit silently in the menu bar. Unless the launch
        // came from a loompa://pair link, which asks its own question.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
            MainActor.assumeIsolated {
                guard let self, !self.openedWithURL, !Watcher.shared.connected else { return }
                self.menu?.showConnect()
            }
        }
    }

    /// A menu-bar app has no menu bar of its own, so without this ⌘V, ⌘C, ⌘X, ⌘A and ⌘Z do
    /// nothing in the Connect dialog's field. (Never shown: the app has no windows to be in front.)
    private static func editMenu() -> NSMenu {
        let main = NSMenu()
        let appItem = NSMenuItem()
        appItem.submenu = NSMenu()
        main.addItem(appItem)
        let editItem = NSMenuItem()
        let edit = NSMenu(title: "Edit")
        edit.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        edit.addItem(withTitle: "Redo", action: Selector(("redo:")), keyEquivalent: "Z")
        edit.addItem(.separator())
        edit.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        edit.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        edit.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        edit.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = edit
        main.addItem(editItem)
        return main
    }

    /// Opened again while running (Finder, Dock, Spotlight): there is no window to bring forward,
    /// so open the menu.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        menu?.showMenu()
        return false
    }

    // loompa://pair?server=…&token=… from the web app's "Connect a Mac".
    func application(_ application: NSApplication, open urls: [URL]) {
        openedWithURL = true
        for url in urls { Watcher.shared.handle(url: url) }
    }
}
