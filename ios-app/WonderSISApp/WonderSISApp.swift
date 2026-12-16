import SwiftUI

struct WonderSISSettings: Codable, Equatable {
    var enabled: Bool = true
    var modernTheme: Bool = true
    var loginEnhance: Bool = true
    var autoRelogin: Bool = true
    var creationEnhance: Bool = true
    var policyReview: Bool = true
    var tableAnalytics: Bool = true
    var injectTableIrrCols: Bool = true
    var assetCache: Bool = true

    enum CodingKeys: String, CodingKey {
        case enabled, modernTheme, loginEnhance, autoRelogin, creationEnhance, policyReview, tableAnalytics, injectTableIrrCols, assetCache
    }

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        enabled = try c.decodeIfPresent(Bool.self, forKey: .enabled) ?? true
        modernTheme = try c.decodeIfPresent(Bool.self, forKey: .modernTheme) ?? true
        loginEnhance = try c.decodeIfPresent(Bool.self, forKey: .loginEnhance) ?? true
        autoRelogin = try c.decodeIfPresent(Bool.self, forKey: .autoRelogin) ?? true
        creationEnhance = try c.decodeIfPresent(Bool.self, forKey: .creationEnhance) ?? true
        policyReview = try c.decodeIfPresent(Bool.self, forKey: .policyReview) ?? true
        tableAnalytics = try c.decodeIfPresent(Bool.self, forKey: .tableAnalytics) ?? true
        injectTableIrrCols = try c.decodeIfPresent(Bool.self, forKey: .injectTableIrrCols) ?? true
        assetCache = try c.decodeIfPresent(Bool.self, forKey: .assetCache) ?? true
    }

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
    @Published var showPolicyReview: Bool = false
    @Published var policyReviewHasLeftRail: Bool = true
    @Published var showAccountCenter: Bool = false
    @Published var accountCenterTab: String = "profile"
    @Published var popupWebView: WebPopupItem? = nil

    var goBackAction: (() -> Void)?
    var goForwardAction: (() -> Void)?
    var reloadAction: (() -> Void)?
    var reloadAssetsAction: (() -> Void)?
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

            if navModel.showPolicyReview {
                VStack(spacing: 0) {
                    if !navModel.policyReviewHasLeftRail {
                        HStack(spacing: 12) {
                            Button(action: { navModel.showPolicyReview = false }) {
                                Text("← 返回工作台首页")
                                    .font(.system(size: 13, weight: .semibold))
                                    .foregroundColor(.white)
                                    .padding(.horizontal, 12)
                                    .padding(.vertical, 6)
                                    .background(Color.white.opacity(0.12))
                                    .cornerRadius(8)
                            }
                            Text("保单检视分析工作台")
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundColor(Color(white: 0.9))
                            Spacer()
                        }
                        .padding(.horizontal, 16)
                        .frame(height: 46)
                        .background(Color(red: 20/255, green: 24/255, blue: 33/255))
                    }
                    PolicyReviewWebView(navModel: navModel)
                        .ignoresSafeArea(edges: .bottom)
                }
                .padding(.leading, navModel.policyReviewHasLeftRail ? 96 : 0)
            }

            if navModel.showAccountCenter {
                VStack(spacing: 0) {
                    HStack(spacing: 12) {
                        Button(action: { navModel.showAccountCenter = false }) {
                            Text("← 返回")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(.white)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 6)
                                .background(Color.white.opacity(0.16))
                                .cornerRadius(8)
                        }
                        Text("用户权益与信息中心")
                            .font(.system(size: 14, weight: .semibold))
                            .foregroundColor(.white)
                        Spacer()
                    }
                    .padding(.horizontal, 16)
                    .frame(height: 46)
                    .background(Color(red: 138/255, green: 10/255, blue: 46/255))

                    AccountCenterWebView(navModel: navModel)
                        .ignoresSafeArea(edges: .bottom)
                }
            }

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

            if !navModel.showPolicyReview && !navModel.showAccountCenter {
                HStack(spacing: 6) {
                    Button(action: {
                        navModel.policyReviewHasLeftRail = false
                        navModel.showPolicyReview = true
                    }) {
                        Label("保单检视", systemImage: "doc.text.magnifyingglass")
                    }
                    Button(action: {
                        navModel.accountCenterTab = "subscription"
                        navModel.showAccountCenter = true
                    }) {
                        Label("会员中心", systemImage: "crown.fill")
                    }
                    Button(action: {
                        navModel.showSettings = true
                    }) {
                        Label("设置", systemImage: "gearshape.fill")
                    }
                }
                .font(.system(size: 12, weight: .semibold))
                .foregroundColor(Color(red: 28/255, green: 25/255, blue: 23/255))
                .padding(.horizontal, 12)
                .padding(.vertical, 7)
                .background(.ultraThinMaterial)
                .cornerRadius(18)
                .shadow(color: Color.black.opacity(0.10), radius: 6, y: 2)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(.top, 10)
                .padding(.trailing, 14)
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
                },
                onOpenPolicyReview: {
                    navModel.showSettings = false
                    navModel.policyReviewHasLeftRail = false
                    navModel.showPolicyReview = true
                },
                onOpenAccountCenter: {
                    navModel.showSettings = false
                    navModel.accountCenterTab = "subscription"
                    navModel.showAccountCenter = true
                },
                onReloadAssets: {
                    navModel.reloadAssetsAction?()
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
