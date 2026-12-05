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
        menu = MenuController()
        Watcher.shared.start()
        // Not connected yet: say so rather than sit silently in the menu bar. Unless the launch
        // came from a loompa://pair link, which asks its own question.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
            MainActor.assumeIsolated {
                guard let self, !self.openedWithURL, !Watcher.shared.connected else { return }
                self.menu?.showConnect()
            }
        }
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
