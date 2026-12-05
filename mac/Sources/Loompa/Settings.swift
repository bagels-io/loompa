import Foundation

/// What the app remembers. The server, interval and so on live in UserDefaults; the device token
/// in a file in Application Support that only this user can read.
///
/// Not the Keychain: an app signed with a self-signed identity gets a keychain password prompt
/// after every rebuild. The token can only add screenshots to this one device's account, and it is
/// revoked from the web app ("Disconnect").
@MainActor
enum Settings {
    private static let d = UserDefaults.standard

    /// Everyone uses this one. A dev server can be set with
    /// `defaults write io.bagels.loompa server http://localhost:3292`, or by a loompa://pair link.
    static let defaultServer = "https://loompa.bagels.io"
    /// Choices in the menu, in seconds.
    static let intervals = [30, 60, 120, 300, 600, 900, 1800]

    /// Apps whose windows are never in a screenshot (left out of the image itself).
    static let defaultExcluded = [
        "com.1password.1password", "com.agilebits.onepassword7", "com.bitwarden.desktop",
        "com.apple.keychainaccess", "com.apple.Passwords",
    ]

    static var server: String {
        get { d.string(forKey: "server")?.trimmingCharacters(in: .whitespaces).nilIfEmpty ?? defaultServer }
        set { d.set(newValue == defaultServer ? nil : newValue, forKey: "server") }
    }

    static var serverOverridden: Bool { server != defaultServer }

    /// Who the server says this Mac belongs to, shown in the menu.
    static var connectedAs: String? {
        get { d.string(forKey: "connectedAs") }
        set { d.set(newValue, forKey: "connectedAs") }
    }

    /// Seconds between screenshots. (Before 0.1.2 this was `intervalMinutes`: still read.)
    static var intervalSeconds: Int {
        get {
            let s = d.integer(forKey: "intervalSeconds")
            if s > 0 { return s }
            let m = d.integer(forKey: "intervalMinutes")
            return m > 0 ? m * 60 : 300
        }
        set { d.set(newValue, forKey: "intervalSeconds"); d.removeObject(forKey: "intervalMinutes") }
    }

    /// "30 seconds", "minute", "5 minutes": for "every …".
    static func every(_ seconds: Int) -> String {
        if seconds < 60 { return "\(seconds) seconds" }
        let m = seconds / 60
        return m == 1 ? "minute" : "\(m) minutes"
    }

    static var intervalText: String { every(intervalSeconds) }

    /// No screenshot when nobody has touched the keyboard or mouse for this long.
    static var idleMinutes: Int {
        get { let v = d.integer(forKey: "idleMinutes"); return v > 0 ? v : 5 }
        set { d.set(newValue, forKey: "idleMinutes") }
    }

    static var paused: Bool {
        get { d.bool(forKey: "paused") }
        set { d.set(newValue, forKey: "paused") }
    }

    /// Paused until this time, then on again by itself.
    static var pausedUntil: Date? {
        get { d.object(forKey: "pausedUntil") as? Date }
        set { d.set(newValue, forKey: "pausedUntil") }
    }

    static var excludedBundles: Set<String> {
        Set(d.stringArray(forKey: "excludedBundles") ?? defaultExcluded)
    }

    /// Longest edge of a screenshot, in pixels.
    static var maxEdge: Int {
        let v = d.integer(forKey: "maxEdge"); return v > 0 ? v : 1920
    }

    /// `defaults write io.bagels.loompa testHooks -bool YES` turns on loompa://capture.
    static var testHooks: Bool { d.bool(forKey: "testHooks") }

    // MARK: files

    static let supportDir: URL = {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Loompa", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true,
                                                 attributes: [.posixPermissions: 0o700])
        return dir
    }()

    static let queueDir: URL = {
        let dir = supportDir.appendingPathComponent("Queue", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true,
                                                 attributes: [.posixPermissions: 0o700])
        return dir
    }()

    private static var tokenFile: URL { supportDir.appendingPathComponent("token") }

    static var token: String? {
        get {
            (try? String(contentsOf: tokenFile, encoding: .utf8))?
                .trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty
        }
        set {
            if let newValue {
                FileManager.default.createFile(atPath: tokenFile.path, contents: Data(newValue.utf8),
                                               attributes: [.posixPermissions: 0o600])
            } else {
                try? FileManager.default.removeItem(at: tokenFile)
            }
        }
    }
}

extension String {
    var nilIfEmpty: String? { isEmpty ? nil : self }
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
