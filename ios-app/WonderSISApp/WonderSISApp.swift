import SwiftUI

struct WonderSISSettings: Codable, Equatable {
    var enabled: Bool = true
    var modernTheme: Bool = true
    var loginEnhance: Bool = true
    var autoRelogin: Bool = true
    var creationEnhance: Bool = true
    var tableAnalytics: Bool = true
    var injectTableIrrCols: Bool = true
    var assetCache: Bool = true

    static let storageKey = "ws_ipad_app_settings"

    static func load() -> WonderSISSettings {
        guard let data = UserDefaults.standard.data(forKey: storageKey),
              let decoded = try? JSONDecoder().decode(WonderSISSettings.self, from: data) else {
            return WonderSISSettings()
        }
        return decoded
    }

    func save() {
        if let data = try? JSONEncoder().encode(self) {
            UserDefaults.standard.set(data, forKey: Self.storageKey)
        }
    }

    func toJSONString() -> String {
        guard let data = try? JSONEncoder().encode(self),
              let str = String(data: data, encoding: .utf8) else {
            return "{}"
        }
        return str
    }
}

final class AppNavigationModel: ObservableObject {
    @Published var canGoBack: Bool = false
    @Published var canGoForward: Bool = false
    @Published var isLoading: Bool = false
    @Published var progress: Double = 0.0
    @Published var currentURL: URL? = nil
    @Published var showSettings: Bool = false
    @Published var popupWebView: WebPopupItem? = nil

    var goBackAction: (() -> Void)?
    var goForwardAction: (() -> Void)?
    var reloadAction: (() -> Void)?
    var loadURLAction: ((URL) -> Void)?
    var syncSettingsAction: ((WonderSISSettings) -> Void)?
}

struct WebPopupItem: Identifiable {
    let id = UUID()
    let webView: AnyObject
}

@main
struct WonderSISApp: App {
    @StateObject private var navModel = AppNavigationModel()
    @State private var settings = WonderSISSettings.load()

    var body: some Scene {
        WindowGroup {
            ContentView(navModel: navModel, settings: $settings)
        }
    }
}

struct ContentView: View {
    @ObservedObject var navModel: AppNavigationModel
    @Binding var settings: WonderSISSettings

    var body: some View {
        ZStack(alignment: .top) {
            Color(red: 247/255, green: 246/255, blue: 244/255)
                .ignoresSafeArea()

            WebViewContainer(navModel: navModel, settings: $settings)
                .ignoresSafeArea(edges: .bottom)

            if navModel.isLoading && navModel.progress > 0 && navModel.progress < 1.0 {
                GeometryReader { geo in
                    Rectangle()
                        .fill(Color(red: 200/255, green: 16/255, blue: 46/255))
                        .frame(width: geo.size.width * CGFloat(navModel.progress), height: 2.5)
                        .animation(.easeOut(duration: 0.18), value: navModel.progress)
                }
                .frame(height: 2.5)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .allowsHitTesting(false)
            }
        }
        .sheet(isPresented: $navModel.showSettings) {
            SettingsSheet(
                settings: $settings,
                onApply: { updated in
                    updated.save()
                    navModel.syncSettingsAction?(updated)
                },
                onNavigate: { url in
                    navModel.showSettings = false
                    navModel.loadURLAction?(url)
                }
            )
        }
        .sheet(item: $navModel.popupWebView) { item in
            if let wv = item.webView as? WKWebViewWrapperTarget {
                PopupWebSheet(webView: wv.webView)
            }
        }
    }
}
