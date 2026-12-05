import Foundation

enum UploadError: Error, LocalizedError {
    /// 401: the token is wrong or was revoked in the web app.
    case unauthorized
    case http(Int, String)
    case badServer

    var errorDescription: String? {
        switch self {
        case .unauthorized: "The server no longer accepts this Mac. Connect it again."
        case .http(let code, let text): "Server said \(code)\(text.isEmpty ? "" : ": \(text)")"
        case .badServer: "Bad server address"
        }
    }
}

/// Screenshots wait on disk (Application Support/Loompa/Queue, `<id>.jpg` + `<id>.json`) until
/// the server has them, so nothing is lost while offline or asleep. Oldest first; the oldest go
/// when there are more than `limit`.
actor Uploader {
    let dir: URL
    let limit: Int
    private var draining = false

    init(dir: URL, limit: Int = 1000) {
        self.dir = dir
        self.limit = limit
    }

    func enqueue(_ shot: Shot) throws {
        let base = dir.appendingPathComponent(shot.meta.client_id)
        try shot.jpeg.write(to: base.appendingPathExtension("jpg"), options: .atomic)
        // The .json last: an item counts as queued once its metadata is there.
        try JSONEncoder().encode(shot.meta).write(to: base.appendingPathExtension("json"), options: .atomic)
        trim()
    }

    /// Metadata files of queued items, oldest first.
    func pending() -> [URL] {
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        return files.filter { $0.pathExtension == "json" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    }

    var count: Int { pending().count }

    /// Throws away everything waiting (on disconnect: it belongs to the account being left).
    func clear() {
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        for f in files { try? FileManager.default.removeItem(at: f) }
    }

    private func remove(_ json: URL) {
        try? FileManager.default.removeItem(at: json)
        try? FileManager.default.removeItem(at: json.deletingPathExtension().appendingPathExtension("jpg"))
    }

    private func trim() {
        let items = pending()
        guard items.count > limit else { return }
        for json in items.prefix(items.count - limit) { remove(json) }
        log.info("queue over \(self.limit): dropped \(items.count - self.limit) oldest")
        // Leftover images without metadata (a crash between the two writes).
        let files = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? []
        let known = Set(pending().map { $0.deletingPathExtension().lastPathComponent })
        for f in files where f.pathExtension == "jpg" && !known.contains(f.deletingPathExtension().lastPathComponent) {
            try? FileManager.default.removeItem(at: f)
        }
    }

    /// Sends everything queued, oldest first. Stops at the first failure (the rest wait for next
    /// time). Returns how many were sent.
    func drain(server: String, token: String) async throws -> Int {
        guard !draining else { return 0 }
        draining = true
        defer { draining = false }
        var sent = 0
        for json in pending() {
            let jpg = json.deletingPathExtension().appendingPathExtension("jpg")
            guard let meta = try? Data(contentsOf: json), let image = try? Data(contentsOf: jpg) else {
                remove(json) // half-written: nothing to send
                continue
            }
            try await API(server: server, token: token).upload(meta: meta, jpeg: image, name: jpg.lastPathComponent)
            remove(json)
            sent += 1
        }
        return sent
    }
}

/// The loompa web app's device API.
struct API: Sendable {
    let server: String
    let token: String

    private func url(_ path: String) throws -> URL {
        let base = server.trimmingCharacters(in: .whitespacesAndNewlines).trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let url = URL(string: base + path), url.scheme == "https" || url.scheme == "http" else { throw UploadError.badServer }
        return url
    }

    private func check(_ data: Data, _ resp: URLResponse) throws {
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        if code == 401 { throw UploadError.unauthorized }
        guard (200..<300).contains(code) else {
            let message = (try? JSONSerialization.jsonObject(with: data) as? [String: Any])?["error"] as? String
            throw UploadError.http(code, message ?? String(String(data: data, encoding: .utf8)?.prefix(120) ?? ""))
        }
    }

    /// `GET /api/device`: who this token belongs to.
    func whoAmI() async throws -> (email: String, name: String) {
        var r = URLRequest(url: try url("/api/device"))
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.timeoutInterval = 20
        let (data, resp) = try await URLSession.shared.data(for: r)
        try check(data, resp)
        let o = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        return (o?["email"] as? String ?? "", o?["name"] as? String ?? "")
    }

    /// `POST /api/captures`, multipart: `meta` (JSON) and `image` (JPEG).
    func upload(meta: Data, jpeg: Data, name: String) async throws {
        let boundary = "loompa-\(UUID().uuidString)"
        var body = Data()
        func part(_ header: String, _ content: Data) {
            body.append(Data("--\(boundary)\r\n\(header)\r\n\r\n".utf8))
            body.append(content)
            body.append(Data("\r\n".utf8))
        }
        part("Content-Disposition: form-data; name=\"meta\"\r\nContent-Type: application/json", meta)
        part("Content-Disposition: form-data; name=\"image\"; filename=\"\(name)\"\r\nContent-Type: image/jpeg", jpeg)
        body.append(Data("--\(boundary)--\r\n".utf8))

        var r = URLRequest(url: try url("/api/captures"))
        r.httpMethod = "POST"
        r.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        r.setValue("multipart/form-data; boundary=\(boundary)", forHTTPHeaderField: "Content-Type")
        r.timeoutInterval = 60
        let (data, resp) = try await URLSession.shared.upload(for: r, from: body)
        try check(data, resp)
    }
}
