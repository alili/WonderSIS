import Foundation
import CryptoKit
import SwiftUI

struct OtaFileEntry: Codable, Equatable {
    let path: String
    let sha256: String
    let size: Int?
}

struct OtaManifestResponse: Codable {
    let ok: Bool?
    let version: String
    let minNativeVersion: String?
    let latestNativeVersion: String?
    let nativeInstallUrl: String?
    let releaseNotes: String?
    let assetBaseUrl: String?
    let files: [OtaFileEntry]
}

struct OtaActiveMeta: Codable {
    let version: String
    let installedAt: TimeInterval
    let files: [String: String]
}

enum SemverUtil {
    static func compare(_ lhs: String, _ rhs: String) -> ComparisonResult {
        let a = lhs.trimmingCharacters(in: CharacterSet(charactersIn: "vV "))
            .split(separator: ".")
            .map { Int($0.prefix(while: { $0.isNumber })) ?? 0 }
        let b = rhs.trimmingCharacters(in: CharacterSet(charactersIn: "vV "))
            .split(separator: ".")
            .map { Int($0.prefix(while: { $0.isNumber })) ?? 0 }
        let maxCount = max(a.count, b.count)
        for idx in 0..<maxCount {
            let av = idx < a.count ? a[idx] : 0
            let bv = idx < b.count ? b[idx] : 0
            if av < bv { return .orderedAscending }
            if av > bv { return .orderedDescending }
        }
        return .orderedSame
    }
}

final class ExtensionAssetStore {
    static let shared = ExtensionAssetStore()

    private let fileManager = FileManager.default
    private let lock = NSLock()

    let bundleAssetsURL: URL
    let otaRootURL: URL
    let activeDirURL: URL
    let activeMetaURL: URL

    private init() {
        bundleAssetsURL = Bundle.main.bundleURL.appendingPathComponent("ExtensionAssets", isDirectory: true)
        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        otaRootURL = appSupport.appendingPathComponent("WonderSISOTA", isDirectory: true)
        activeDirURL = otaRootURL.appendingPathComponent("active", isDirectory: true)
        activeMetaURL = otaRootURL.appendingPathComponent("active-meta.json")
        try? fileManager.createDirectory(at: otaRootURL, withIntermediateDirectories: true)
        cleanupStaleOtaIfNeeded()
    }

    var bundleVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0.0"
    }

    func activeMeta() -> OtaActiveMeta? {
        guard let data = try? Data(contentsOf: activeMetaURL),
              let meta = try? JSONDecoder().decode(OtaActiveMeta.self, from: data) else {
            return nil
        }
        return meta
    }

    var isUsingOtaAssets: Bool {
        guard let meta = activeMeta() else { return false }
        return SemverUtil.compare(meta.version, bundleVersion) == .orderedDescending
            && fileManager.fileExists(atPath: activeDirURL.path)
    }

    var effectiveVersion: String {
        if isUsingOtaAssets, let meta = activeMeta() {
            return meta.version
        }
        return bundleVersion
    }

    func cleanupStaleOtaIfNeeded() {
        guard let meta = activeMeta() else { return }
        if SemverUtil.compare(meta.version, bundleVersion) != .orderedDescending {
            resetToBundle()
        }
    }

    func resetToBundle() {
        lock.lock()
        defer { lock.unlock() }
        try? fileManager.removeItem(at: activeDirURL)
        try? fileManager.removeItem(at: activeMetaURL)
    }

    func sanitizeRelativePath(_ raw: String) -> String? {
        let trimmed = raw.trimmingCharacters(in: CharacterSet(charactersIn: "/ "))
        guard !trimmed.isEmpty,
              !trimmed.contains(".."),
              !trimmed.contains("\\") else {
            return nil
        }
        return trimmed
    }

    func readData(_ relativePath: String) -> Data? {
        guard let clean = sanitizeRelativePath(relativePath) else { return nil }
        lock.lock()
        let useOta = isUsingOtaAssets
        lock.unlock()

        if useOta {
            let otaFile = activeDirURL.appendingPathComponent(clean).standardizedFileURL
            if otaFile.path.hasPrefix(activeDirURL.standardizedFileURL.path),
               let data = try? Data(contentsOf: otaFile) {
                return data
            }
        }

        let bundleFile = bundleAssetsURL.appendingPathComponent(clean).standardizedFileURL
        guard bundleFile.path.hasPrefix(bundleAssetsURL.standardizedFileURL.path) else {
            return nil
        }
        return try? Data(contentsOf: bundleFile)
    }

    func readString(_ relativePath: String) -> String? {
        guard let data = readData(relativePath) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func currentFileSha256Map() -> [String: String] {
        if isUsingOtaAssets, let meta = activeMeta() {
            return meta.files
        }
        let bundleManifestURL = bundleAssetsURL.appendingPathComponent("ota-manifest.json")
        if let data = try? Data(contentsOf: bundleManifestURL),
           let parsed = try? JSONDecoder().decode(OtaManifestResponse.self, from: data) {
            var map: [String: String] = [:]
            for f in parsed.files {
                map[f.path] = f.sha256
            }
            return map
        }
        return [:]
    }

    func installStagedAssets(stagingDir: URL, meta: OtaActiveMeta) throws {
        lock.lock()
        defer { lock.unlock() }

        let backupDir = otaRootURL.appendingPathComponent("backup", isDirectory: true)
        try? fileManager.removeItem(at: backupDir)

        if fileManager.fileExists(atPath: activeDirURL.path) {
            try fileManager.moveItem(at: activeDirURL, to: backupDir)
        }

        do {
            try fileManager.moveItem(at: stagingDir, to: activeDirURL)
            let metaData = try JSONEncoder().encode(meta)
            try metaData.write(to: activeMetaURL, options: .atomic)
            try? fileManager.removeItem(at: backupDir)
        } catch {
            if !fileManager.fileExists(atPath: activeDirURL.path),
               fileManager.fileExists(atPath: backupDir.path) {
                try? fileManager.moveItem(at: backupDir, to: activeDirURL)
            }
            throw error
        }
    }

    static func sha256Hex(of data: Data) -> String {
        let digest = SHA256.hash(data: data)
        return digest.map { String(format: "%02x", $0) }.joined()
    }
}

enum AppUpdateStatus: Equatable {
    case idle
    case checking
    case downloading(progress: Double, detail: String)
    case readyToApply(version: String, releaseNotes: String)
    case nativeUpdateRequired(version: String, installUrl: String, releaseNotes: String)
    case upToDate(version: String)
    case error(String)
}

@MainActor
final class AppUpdateManager: ObservableObject {
    static let shared = AppUpdateManager()

    private static let autoCheckKey = "ws_ipad_ota_auto_check"
    private static let manifestURLString = "https://wonder-sis.defu.wang/api/v1/app/ipad/manifest"

    @Published var status: AppUpdateStatus = .idle
    @Published var effectiveVersion: String
    @Published var isUsingOta: Bool
    @Published var lastCheckedAt: Date?
    @Published var bannerDismissedForVersion: String? = nil
    @Published var autoCheckEnabled: Bool {
        didSet {
            UserDefaults.standard.set(autoCheckEnabled, forKey: Self.autoCheckKey)
        }
    }

    private var isCheckingOrDownloading = false

    private init() {
        if UserDefaults.standard.object(forKey: Self.autoCheckKey) == nil {
            UserDefaults.standard.set(true, forKey: Self.autoCheckKey)
        }
        autoCheckEnabled = UserDefaults.standard.bool(forKey: Self.autoCheckKey)
        effectiveVersion = ExtensionAssetStore.shared.effectiveVersion
        isUsingOta = ExtensionAssetStore.shared.isUsingOtaAssets
    }

    func refreshStateFromStore() {
        effectiveVersion = ExtensionAssetStore.shared.effectiveVersion
        isUsingOta = ExtensionAssetStore.shared.isUsingOtaAssets
    }

    func resetToBuiltInAssets(reloadAction: (() -> Void)?) {
        ExtensionAssetStore.shared.resetToBundle()
        refreshStateFromStore()
        status = .idle
        reloadAction?()
    }

    func checkOnLaunchIfEnabled() {
        guard autoCheckEnabled else { return }
        Task {
            try? await Task.sleep(nanoseconds: 1_500_000_000)
            await checkAndApplyUpdate(silent: true)
        }
    }

    func checkAndApplyUpdate(silent: Bool) async {
        guard !isCheckingOrDownloading else { return }
        isCheckingOrDownloading = true
        defer { isCheckingOrDownloading = false }

        if !silent {
            status = .checking
        }

        do {
            let querySuffix = silent ? "" : "?force=1"
            guard let manifestURL = URL(string: Self.manifestURLString + querySuffix) else {
                throw NSError(domain: "WonderSISOTA", code: -1, userInfo: [NSLocalizedDescriptionKey: "更新地址无效"])
            }
            var req = URLRequest(url: manifestURL)
            req.timeoutInterval = 15
            req.cachePolicy = .reloadIgnoringLocalCacheData

            let (data, response) = try await URLSession.shared.data(for: req)
            if let http = response as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                throw NSError(domain: "WonderSISOTA", code: http.statusCode, userInfo: [NSLocalizedDescriptionKey: "检查更新失败 (HTTP \(http.statusCode))"])
            }

            let manifest = try JSONDecoder().decode(OtaManifestResponse.self, from: data)
            lastCheckedAt = Date()

            let bundleVer = ExtensionAssetStore.shared.bundleVersion
            if let minNative = manifest.minNativeVersion,
               SemverUtil.compare(minNative, bundleVer) == .orderedDescending {
                status = .nativeUpdateRequired(
                    version: manifest.latestNativeVersion ?? minNative,
                    installUrl: manifest.nativeInstallUrl ?? "",
                    releaseNotes: manifest.releaseNotes ?? "需要安装新版 iPadOS 客户端以支持最新功能。"
                )
                return
            }

            let currentEffective = ExtensionAssetStore.shared.effectiveVersion
            if SemverUtil.compare(manifest.version, currentEffective) != .orderedDescending {
                if !silent {
                    status = .upToDate(version: currentEffective)
                } else {
                    status = .idle
                }
                return
            }

            try await downloadAndStageUpdate(manifest: manifest, silent: silent)
            refreshStateFromStore()
            bannerDismissedForVersion = nil
            status = .readyToApply(
                version: manifest.version,
                releaseNotes: manifest.releaseNotes ?? "已下载 WonderSIS v\(manifest.version) 最新组件与样式。"
            )
        } catch {
            if !silent {
                status = .error(error.localizedDescription)
            }
        }
    }

    private func downloadAndStageUpdate(manifest: OtaManifestResponse, silent: Bool) async throws {
        let store = ExtensionAssetStore.shared
        let fm = FileManager.default
        let stagingDir = store.otaRootURL.appendingPathComponent("staging-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)

        defer {
            try? fm.removeItem(at: stagingDir)
        }

        let localHashes = store.currentFileSha256Map()
        let baseAssetURLString = (manifest.assetBaseUrl?.isEmpty == false)
            ? manifest.assetBaseUrl!
            : "https://wonder-sis.defu.wang/api/v1/app/ipad/asset"

        var filesToDownload: [OtaFileEntry] = []
        var reusedFiles: [OtaFileEntry] = []

        for entry in manifest.files {
            guard store.sanitizeRelativePath(entry.path) != nil else { continue }
            if let existingHash = localHashes[entry.path],
               existingHash.lowercased() == entry.sha256.lowercased(),
               let existingData = store.readData(entry.path),
               ExtensionAssetStore.sha256Hex(of: existingData).lowercased() == entry.sha256.lowercased() {
                reusedFiles.append(entry)
                let destURL = stagingDir.appendingPathComponent(entry.path)
                try fm.createDirectory(at: destURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                try existingData.write(to: destURL, options: .atomic)
            } else {
                filesToDownload.append(entry)
            }
        }

        let totalDownloadCount = max(1, filesToDownload.count)
        if !silent || !filesToDownload.isEmpty {
            status = .downloading(progress: 0.05, detail: "正在更新 \(filesToDownload.count) 个增量文件...")
        }

        let batchSize = 6
        var completed = 0
        var downloadedHashes: [String: String] = [:]
        for entry in reusedFiles {
            downloadedHashes[entry.path] = entry.sha256
        }

        for batchStart in stride(from: 0, to: filesToDownload.count, by: batchSize) {
            let batchEnd = min(batchStart + batchSize, filesToDownload.count)
            let batch = Array(filesToDownload[batchStart..<batchEnd])

            let batchResults: [(String, String, Data)] = try await withThrowingTaskGroup(of: (String, String, Data).self) { group in
                for entry in batch {
                    group.addTask {
                        let encodedPath = entry.path
                            .split(separator: "/")
                            .map { String($0).addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? String($0) }
                            .joined(separator: "/")
                        let urlString = "\(baseAssetURLString)/\(encodedPath)?v=\(manifest.version)"
                        guard let url = URL(string: urlString) else {
                            throw NSError(domain: "WonderSISOTA", code: -2, userInfo: [NSLocalizedDescriptionKey: "资源地址无效: \(entry.path)"])
                        }
                        var req = URLRequest(url: url)
                        req.timeoutInterval = 20
                        let (fileData, res) = try await URLSession.shared.data(for: req)
                        if let http = res as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
                            throw NSError(domain: "WonderSISOTA", code: http.statusCode, userInfo: [NSLocalizedDescriptionKey: "下载 \(entry.path) 失败 (\(http.statusCode))"])
                        }
                        let actualSha = ExtensionAssetStore.sha256Hex(of: fileData)
                        guard actualSha.lowercased() == entry.sha256.lowercased() else {
                            throw NSError(domain: "WonderSISOTA", code: -3, userInfo: [NSLocalizedDescriptionKey: "文件校验失败: \(entry.path)"])
                        }
                        return (entry.path, actualSha, fileData)
                    }
                }

                var items: [(String, String, Data)] = []
                for try await result in group {
                    items.append(result)
                }
                return items
            }

            for (path, sha, fileData) in batchResults {
                let destURL = stagingDir.appendingPathComponent(path)
                try fm.createDirectory(at: destURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                try fileData.write(to: destURL, options: .atomic)
                downloadedHashes[path] = sha
                completed += 1
            }

            let progress = Double(completed) / Double(totalDownloadCount)
            status = .downloading(progress: progress, detail: "已下载 \(completed)/\(filesToDownload.count) 个文件")
        }

        let meta = OtaActiveMeta(
            version: manifest.version,
            installedAt: Date().timeIntervalSince1970,
            files: downloadedHashes
        )
        try store.installStagedAssets(stagingDir: stagingDir, meta: meta)
    }
}
