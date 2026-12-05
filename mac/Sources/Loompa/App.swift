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

    func applicationDidFinishLaunching(_ notification: Notification) {
        menu = MenuController()
        Watcher.shared.start()
    }

    // loompa://pair?server=…&token=… from the web app's "Connect a Mac".
    func application(_ application: NSApplication, open urls: [URL]) {
        for url in urls { Watcher.shared.handle(url: url) }
    }
}
