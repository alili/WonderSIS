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
        ZStack(alignment: .topTrailing) {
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

            // Floating compact capsule toolbar in top-right corner
            HStack(spacing: 4) {
                Button(action: { navModel.goBackAction?() }) {
                    Image(systemName: "chevron.left")
                        .font(.system(size: 13, weight: .semibold))
                        .frame(width: 30, height: 30)
                }
                .disabled(!navModel.canGoBack)
                .opacity(navModel.canGoBack ? 1.0 : 0.35)

                Button(action: { navModel.goForwardAction?() }) {
                    Image(systemName: "chevron.right")
                        .font(.system(size: 13, weight: .semibold))
                        .frame(width: 30, height: 30)
                }
                .disabled(!navModel.canGoForward)
                .opacity(navModel.canGoForward ? 1.0 : 0.35)

                Button(action: { navModel.reloadAction?() }) {
                    Image(systemName: navModel.isLoading ? "xmark" : "arrow.clockwise")
                        .font(.system(size: 13, weight: .semibold))
                        .frame(width: 30, height: 30)
                }

                Divider()
                    .frame(height: 16)
                    .padding(.horizontal, 2)

                Button(action: { navModel.showSettings = true }) {
                    HStack(spacing: 4) {
                        Circle()
                            .fill(settings.enabled ? Color(red: 5/255, green: 150/255, blue: 105/255) : Color.gray)
                            .frame(width: 7, height: 7)
                        Image(systemName: "slider.horizontal.3")
                            .font(.system(size: 13, weight: .semibold))
                    }
                    .padding(.horizontal, 8)
                    .frame(height: 30)
                }
            }
            .foregroundColor(Color(red: 20/255, green: 24/255, blue: 33/255))
            .padding(.horizontal, 6)
            .padding(.vertical, 4)
            .background(.ultraThinMaterial, in: Capsule())
            .overlay(
                Capsule()
                    .stroke(Color.black.opacity(0.08), lineWidth: 1)
            )
            .shadow(color: Color.black.opacity(0.08), radius: 8, x: 0, y: 2)
            .padding(.top, 10)
            .padding(.trailing, 14)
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
