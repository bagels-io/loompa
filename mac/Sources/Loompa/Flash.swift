import AppKit

/// A white flash over every screen, like a camera, to show a screenshot is being taken. Drawn in
/// Loompa's own windows, which screenshots leave out.
/// Softer when Reduce Motion is on.
@MainActor
enum Flash {
    private static var windows: [NSWindow] = []

    static func show() {
        windows.forEach { $0.close() }
        let peak: CGFloat = NSWorkspace.shared.accessibilityDisplayShouldReduceMotion ? 0.25 : 0.55
        windows = NSScreen.screens.map { screen in
            let w = NSWindow(contentRect: screen.frame, styleMask: .borderless, backing: .buffered, defer: false)
            w.isReleasedWhenClosed = false
            w.backgroundColor = .white
            w.isOpaque = false
            w.alphaValue = 0
            w.ignoresMouseEvents = true
            w.level = .screenSaver
            w.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
            w.setFrame(screen.frame, display: false)
            w.orderFrontRegardless()
            return w
        }
        let shown = windows
        NSAnimationContext.runAnimationGroup({ ctx in
            ctx.duration = 0.06
            shown.forEach { $0.animator().alphaValue = peak }
        }, completionHandler: {
            MainActor.assumeIsolated { fadeOut(shown) }
        })
    }

    private static func fadeOut(_ shown: [NSWindow]) {
            NSAnimationContext.runAnimationGroup({ ctx in
                ctx.duration = 0.35
                ctx.timingFunction = CAMediaTimingFunction(name: .easeOut)
                shown.forEach { $0.animator().alphaValue = 0 }
            }, completionHandler: {
                MainActor.assumeIsolated {
                    shown.forEach { $0.close() }
                    if windows.first === shown.first { windows = [] }
                }
            })
    }
}
