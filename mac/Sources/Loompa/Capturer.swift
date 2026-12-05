import AppKit
import ScreenCaptureKit
import UniformTypeIdentifiers

/// One screenshot of one display, ready to queue.
struct Shot: Sendable {
    let jpeg: Data
    let meta: ShotMeta
}

/// What the server's `POST /api/captures` takes as `meta` (see loompa src/server/captures.ts).
struct ShotMeta: Codable, Sendable {
    var client_id: String
    var captured_at: String
    var display: Int
    var width: Int
    var height: Int
    var app_bundle: String
    var app_name: String
    var window_title: String
}

/// The app in front when a screenshot is taken.
struct FrontApp: Sendable {
    let pid: pid_t
    let bundle: String
    let name: String

    init(pid: pid_t, bundle: String, name: String) {
        self.pid = pid; self.bundle = bundle; self.name = name
    }

    init(_ app: NSRunningApplication) {
        self.init(pid: app.processIdentifier, bundle: app.bundleIdentifier ?? "", name: app.localizedName ?? "")
    }

    /// The last app other than Loompa to come to the front: opening Loompa's menu, or a
    /// loompa:// link, makes Loompa itself the front app for a moment.
    @MainActor static var lastOther: FrontApp?

    @MainActor static func current() -> FrontApp? {
        guard let app = NSWorkspace.shared.frontmostApplication else { return lastOther }
        if app.processIdentifier == getpid() { return lastOther }
        return FrontApp(app)
    }
}

enum Capturer {
    /// Takes a screenshot of every display, main display first. Windows of `excluded` apps (and of
    /// this app) are left out of the image. The title of the front window is noted unless its app
    /// is excluded.
    static func captureAll(front: FrontApp?, excluded: Set<String>, maxEdge: Int) async throws -> [Shot] {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        let me = getpid()
        let hidden = content.applications.filter { excluded.contains($0.bundleIdentifier) || $0.processID == me }

        let frontExcluded = front.map { excluded.contains($0.bundle) } ?? false
        let title = frontExcluded ? "" : content.windows.first {
            $0.owningApplication?.processID == front?.pid && $0.windowLayer == 0 && $0.isOnScreen
        }?.title ?? ""

        let now = Date()
        let stamp = Self.stamp.string(from: now)
        let iso = ISO8601DateFormatter().string(from: now)
        let nonce = String(UUID().uuidString.prefix(6))
        let mainID = CGMainDisplayID()
        let displays = content.displays.sorted { ($0.displayID == mainID ? 0 : 1, $0.displayID) < ($1.displayID == mainID ? 0 : 1, $1.displayID) }

        var shots: [Shot] = []
        for (index, display) in displays.enumerated() {
            let filter = SCContentFilter(display: display, excludingApplications: hidden, exceptingWindows: [])
            let scale = CGFloat(filter.pointPixelScale)
            let pixelW = filter.contentRect.width * scale, pixelH = filter.contentRect.height * scale
            let factor = min(1, CGFloat(maxEdge) / max(pixelW, pixelH))
            let config = SCStreamConfiguration()
            config.width = Int((pixelW * factor).rounded())
            config.height = Int((pixelH * factor).rounded())
            config.showsCursor = false
            let image = try await SCScreenshotManager.captureImage(contentFilter: filter, configuration: config)
            guard let jpeg = Self.jpeg(image, quality: 0.6) else { continue }
            shots.append(Shot(jpeg: jpeg, meta: ShotMeta(
                client_id: "\(stamp)-d\(index)-\(nonce)", captured_at: iso, display: index,
                width: image.width, height: image.height,
                app_bundle: front?.bundle ?? "", app_name: front?.name ?? "", window_title: title)))
        }
        return shots
    }

    /// Sortable, file-name-safe: queue files are sent oldest first by name.
    private static let stamp: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone(identifier: "UTC")
        f.dateFormat = "yyyyMMdd'T'HHmmss'Z'"
        return f
    }()

    static func jpeg(_ image: CGImage, quality: Double) -> Data? {
        let data = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
        return CGImageDestinationFinalize(dest) ? data as Data : nil
    }
}

/// Whether now is a time to take a screenshot at all.
enum Presence {
    /// The lock screen is up (or the login window, after fast user switching).
    static var screenLocked: Bool {
        guard let session = CGSessionCopyCurrentDictionary() as? [String: Any] else { return false }
        return (session["CGSSessionScreenIsLocked"] as? Bool) == true
            || (session[kCGSessionOnConsoleKey as String] as? Bool) == false
    }

    /// Seconds since the last keyboard, mouse or trackpad input.
    static var idleSeconds: TimeInterval {
        let kinds: [CGEventType] = [.keyDown, .mouseMoved, .leftMouseDown, .rightMouseDown, .otherMouseDown, .scrollWheel, .leftMouseDragged]
        return kinds.map { CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: $0) }.min() ?? 0
    }
}
