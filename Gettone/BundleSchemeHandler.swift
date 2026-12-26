import Foundation
import WebKit

/// Serve i file dell'app web dal pacchetto, senza server e senza rete.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "gettone"

    private let store: SaveStore
    private let root = Bundle.main.bundleURL.appendingPathComponent("www", isDirectory: true).standardizedFileURL
    private let queue = DispatchQueue(label: "gettone.file", qos: .userInitiated)
    private var active = Set<ObjectIdentifier>() // solo dal thread principale

    init(store: SaveStore) { self.store = store }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let id = ObjectIdentifier(task)
        active.insert(id)
        guard let url = task.request.url else { return }
        queue.async {
            let data = self.read(url)
            DispatchQueue.main.async {
                guard self.active.remove(id) != nil else { return }
                let headers = ["Content-Type": Self.type(for: url.pathExtension),
                               "Content-Length": String(data?.count ?? 0),
                               "Cache-Control": "no-cache"]
                let response = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200,
                                               httpVersion: "HTTP/1.1", headerFields: headers)!
                task.didReceive(response)
                task.didReceive(data ?? Data())
                task.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        active.remove(ObjectIdentifier(task))
    }

    private func read(_ url: URL) -> Data? {
        let path = url.path // già decodificato
        if path == "/__saves" { return store.index() }
        if path.hasPrefix("/__saves/") { return store.read(key: String(path.dropFirst("/__saves/".count))) }
        if path == "/__inbox" { return store.inboxNames() }
        if path.hasPrefix("/__inbox/") { return Int(path.dropFirst("/__inbox/".count)).flatMap(store.inboxFile) }
        let file = root.appendingPathComponent(path == "/" ? "index.html" : String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/") else { return nil }
        return try? Data(contentsOf: file, options: .mappedIfSafe)
    }

    private static func type(for ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest", "": return "application/json; charset=utf-8"
        case "wasm": return "application/wasm"
        case "png": return "image/png"
        case "woff2": return "font/woff2"
        default: return "application/octet-stream"
        }
    }
}
