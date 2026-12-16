import SwiftUI

struct SettingsSheet: View {
    @Binding var settings: WonderSISSettings
    let onApply: (WonderSISSettings) -> Void
    let onNavigate: (URL) -> Void

    var onOpenPolicyReview: (() -> Void)? = nil
    var onOpenAccountCenter: (() -> Void)? = nil
    var onReloadAssets: (() -> Void)? = nil

    @Environment(\.dismiss) private var dismiss

    private var appVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.1.4"
    }

    var body: some View {
        NavigationView {
            Form {
                Section {
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: "lock.shield.fill")
                            .foregroundColor(Color(red: 5/255, green: 150/255, blue: 105/255))
                            .font(.title3)
                        Text("本系统不上传任何客户隐私信息到服务器，所有计算均依赖官方接口和互联网公开信息")
                            .font(.footnote.weight(.semibold))
                            .foregroundColor(Color(red: 6/255, green: 95/255, blue: 70/255))
                    }
                    .padding(.vertical, 4)
                }

                Section(header: Text("核心控制")) {
                    Toggle("启用 WonderSIS 增强", isOn: $settings.enabled)
                    Toggle("现代界面主题（私人银行风）", isOn: $settings.modernTheme)
                        .disabled(!settings.enabled)
                }

                Section(header: Text("功能模块")) {
                    Toggle("登录页优化与记住凭证", isOn: $settings.loginEnhance)
                        .disabled(!settings.enabled)
                    Toggle("会话超时自动重新登录", isOn: $settings.autoRelogin)
                        .disabled(!settings.enabled || !settings.loginEnhance)
                    Toggle("计划书创建与直通车增强", isOn: $settings.creationEnhance)
                        .disabled(!settings.enabled)
                    Toggle("保单检视选项卡", isOn: $settings.policyReview)
                        .disabled(!settings.enabled)
                    Toggle("利益表 IRR / 单利与图表分析", isOn: $settings.tableAnalytics)
                        .disabled(!settings.enabled)
                    Toggle("利益表内嵌 IRR / 单利列", isOn: $settings.injectTableIrrCols)
                        .disabled(!settings.enabled || !settings.tableAnalytics)
                }

                Section(header: Text("快捷导航")) {
                    Button("前往首页 / 登录页") {
                        if let url = URL(string: "https://m.aia.com.cn/NewSIS/SIS/web/login/login.html") {
                            onNavigate(url)
                        }
                    }
                    Button("前往我的建议书") {
                        if let url = URL(string: "https://m.aia.com.cn/NewSIS/SIS/web/myRecommendation/myRecommendationIndex.html") {
                            onNavigate(url)
                        }
                    }
                    Button("前往产品直通车") {
                        if let url = URL(string: "https://m.aia.com.cn/NewSIS/SIS/web/productModem/productModemIndex.html") {
                            onNavigate(url)
                        }
                    }
                    Button("打开保单检视") {
                        onOpenPolicyReview?()
                        dismiss()
                    }
                }

                Section(header: Text("会员与法律条款")) {
                    Button("用户权益与订阅中心") {
                        onOpenAccountCenter?()
                        dismiss()
                    }
                    if let privacyUrl = URL(string: "https://wonder-sis.defu.wang/privacy") {
                        Link("隐私政策（Privacy Policy）", destination: privacyUrl)
                    }
                    if let termsUrl = URL(string: "https://wonder-sis.defu.wang/terms") {
                        Link("服务条款与自动续订协议（Terms of Use）", destination: termsUrl)
                    }
                }

                Section(footer: Text("WonderSIS iPadOS 独立版 v\(appVersion)\n修改开关后点击右上角“应用并刷新”立即生效。")) {
                    EmptyView()
                }
            }
            .navigationTitle("WonderSIS 设置")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarLeading) {
                    Button("取消") { dismiss() }
                }
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button("应用并刷新") {
                        onApply(settings)
                        dismiss()
                    }
                    .font(.body.weight(.semibold))
                    .foregroundColor(Color(red: 200/255, green: 16/255, blue: 46/255))
                }
            }
        }
        .navigationViewStyle(.stack)
    }
}
