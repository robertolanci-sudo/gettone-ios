import Foundation

/// Copia i salvataggi in Documenti (visibili nell'app File e inclusi nel backup di iCloud)
/// e tiene i file ricevuti da altre app finché la raccolta non li ha letti.
final class SaveStore {
    private let folder: URL
    private let lock = NSLock()
    private var files: [URL] = []
    private let temp = FileManager.default.temporaryDirectory.appendingPathComponent("in-arrivo", isDirectory: true)

    init() {
        let documents = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        folder = documents.appendingPathComponent("Salvataggi", isDirectory: true)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    }

    // MARK: Salvataggi. La chiave "impronta:posizione" diventa "impronta_posizione.sav"

    private func file(for key: String) -> URL? {
        let name = key.replacingOccurrences(of: ":", with: "_")
        guard !name.isEmpty, name.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "_") }) else { return nil }
        return folder.appendingPathComponent(name + ".sav")
    }

    func write(key: String, data: Data, time: Double) {
        guard let url = file(for: key) else { return }
        DispatchQueue.global(qos: .utility).async {
            try? data.write(to: url, options: .atomic)
            try? FileManager.default.setAttributes([.modificationDate: Date(timeIntervalSince1970: time / 1000)],
                                                   ofItemAtPath: url.path)
        }
    }

    func read(key: String) -> Data? {
        file(for: key).flatMap { try? Data(contentsOf: $0) }
    }

    func index() -> Data {
        let urls = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
        let list: [[String: Any]] = urls.filter { $0.pathExtension == "sav" }.map { url in
            let name = url.deletingPathExtension().lastPathComponent
            let date = (try? url.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date()
            return ["k": name.replacingOccurrences(of: "_", with: ":"), "ts": (date.timeIntervalSince1970 * 1000).rounded()]
        }
        return (try? JSONSerialization.data(withJSONObject: list)) ?? Data("[]".utf8)
    }

    // MARK: File in arrivo

    var inbox: [URL] {
        lock.lock(); defer { lock.unlock() }
        return files
    }

    func addToInbox(_ urls: [URL]) {
        try? FileManager.default.createDirectory(at: temp, withIntermediateDirectories: true)
        var copied: [URL] = []
        for url in urls {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            let target = temp.appendingPathComponent(url.lastPathComponent)
            try? FileManager.default.removeItem(at: target)
            if (try? FileManager.default.copyItem(at: url, to: target)) != nil { copied.append(target) }
        }
        lock.lock(); files += copied; lock.unlock()
    }

    func inboxNames() -> Data {
        (try? JSONSerialization.data(withJSONObject: inbox.map { $0.lastPathComponent })) ?? Data("[]".utf8)
    }

    func inboxFile(_ index: Int) -> Data? {
        let list = inbox
        return list.indices.contains(index) ? try? Data(contentsOf: list[index], options: .mappedIfSafe) : nil
    }

    func clearInbox() {
        lock.lock(); let old = files; files = []; lock.unlock()
        old.forEach { try? FileManager.default.removeItem(at: $0) }
    }
}
