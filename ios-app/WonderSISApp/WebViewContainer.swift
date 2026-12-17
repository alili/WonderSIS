import SwiftUI
import WebKit
import UIKit

final class WKWebViewWrapperTarget {
    let webView: WKWebView
    init(webView: WKWebView) {
        self.webView = webView
    }
}

struct WebViewContainer: UIViewRepresentable {
    @ObservedObject var navModel: AppNavigationModel
    @Binding var settings: WonderSISSettings

    static let initialURL = URL(string: "https://m.aia.com.cn/NewSIS/SIS/web/login/login.html")!
    static let desktopSafariUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"

    func makeCoordinator() -> Coordinator {
        Coordinator(navModel: navModel, settings: settings)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = true

        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: "wsDownload")
        contentController.add(context.coordinator, name: "wsPrint")
        contentController.add(context.coordinator, name: "wsPolicyReview")
        contentController.add(context.coordinator, name: "wsAccountCenter")
        contentController.add(context.coordinator, name: "wsAppleIAP")
        contentController.add(context.coordinator, name: "wsAccountSync")
        contentController.add(context.coordinator, name: "wsExpressProducts")
        Self.injectWonderSISScripts(into: contentController, settings: settings)
        config.userContentController = contentController

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.customUserAgent = Self.desktopSafariUA
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .automatic
        webView.backgroundColor = UIColor(red: 247/255, green: 246/255, blue: 244/255, alpha: 1)

        context.coordinator.bind(webView: webView)
        webView.load(URLRequest(url: Self.initialURL))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.latestSettings = settings
    }

    private static func readAsset(_ relativePath: String) -> String? {
        return ExtensionAssetStore.shared.readString(relativePath)
    }

    private static func jsStringLiteral(_ value: String) -> String {
        guard let data = try? JSONEncoder().encode(value),
              let encoded = String(data: data, encoding: .utf8) else {
            return "\"\""
        }
        return encoded
    }

    private static func wrapForNewSIS(_ scriptBody: String) -> String {
        return """
        (function() {
          try {
            if (!location || location.hostname.indexOf('aia.com.cn') === -1 || location.pathname.indexOf('/NewSIS') === -1) return;
          } catch (e) { return; }
          \(scriptBody)
        })();
        """
    }

    static func injectWonderSISScripts(into controller: WKUserContentController, settings: WonderSISSettings) {
        let settingsJSON = settings.toJSONString()
        let bridgeScript = """
        (function() {
          if (!window.__wsPrintBridgeInstalled) {
            window.__wsPrintBridgeInstalled = true;
            window.print = function() {
              try {
                if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsPrint) {
                  window.webkit.messageHandlers.wsPrint.postMessage({
                    title: (typeof document !== 'undefined' && document.title) ? document.title : 'WonderSIS 建议书'
                  });
                }
              } catch (e) {}
            };
          }

          try {
            var proto = (typeof location !== 'undefined' && location.protocol) ? location.protocol : '';
            var isBlankFrame = (proto === 'about:' || proto === 'blob:' || proto === 'data:');
            var isNewSIS = (typeof location !== 'undefined' && location.hostname.indexOf('aia.com.cn') !== -1 && location.pathname.indexOf('/NewSIS') !== -1);
            if (!isNewSIS && !isBlankFrame) return;
            if (isNewSIS) {
              var s = \(settingsJSON);
              localStorage.setItem('ws_settings_cache', JSON.stringify(s));
              localStorage.setItem('ws_settings', JSON.stringify(s));
            }
          } catch (e) {}

          if (window.__wsIpadBridgeInstalled) return;
          window.__wsIpadBridgeInstalled = true;

          window.__wsSyncAppSettings = function(nextSettings) {
            try {
              localStorage.setItem('ws_settings_cache', JSON.stringify(nextSettings));
              localStorage.setItem('ws_settings', JSON.stringify(nextSettings));
            } catch (e) {}
            location.reload();
          };

          function sendBase64(filename, dataUrlOrBase64) {
            var idx = dataUrlOrBase64.indexOf(',');
            var b64 = idx !== -1 ? dataUrlOrBase64.slice(idx + 1) : dataUrlOrBase64;
            if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsDownload) {
              window.webkit.messageHandlers.wsDownload.postMessage({
                filename: filename || 'WonderSIS-export',
                base64: b64
              });
            }
          }

          var origClick = HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click = function() {
            try {
              var href = this.getAttribute('href') || this.href || '';
              var dl = this.getAttribute('download');
              if (dl && (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0)) {
                var filename = dl || 'WonderSIS-export';
                if (href.indexOf('data:') === 0) {
                  sendBase64(filename, href);
                  return;
                }
                fetch(href).then(function(r) { return r.blob(); }).then(function(blob) {
                  var reader = new FileReader();
                  reader.onloadend = function() {
                    if (typeof reader.result === 'string') {
                      sendBase64(filename, reader.result);
                    }
                  };
                  reader.readAsDataURL(blob);
                }).catch(function() {});
                return;
              }
            } catch (e) {}
            return origClick.apply(this, arguments);
          };
        })();
        """
        controller.addUserScript(WKUserScript(source: bridgeScript, injectionTime: .atDocumentStart, forMainFrameOnly: false))

        let cssFiles = [
            "src/styles/wondersis-theme.css",
            "src/styles/wondersis-components.css"
        ]
        for (idx, cssPath) in cssFiles.enumerated() {
            if let css = readAsset(cssPath) {
                let literal = jsStringLiteral(css)
                let cssScript = wrapForNewSIS("""
                (function() {
                  var id = 'ws-ipad-css-\(idx)';
                  if (document.getElementById(id)) return;
                  var st = document.createElement('style');
                  st.id = id;
                  st.textContent = \(literal);
                  (document.head || document.documentElement).appendChild(st);
                })();
                """)
                controller.addUserScript(WKUserScript(source: cssScript, injectionTime: .atDocumentStart, forMainFrameOnly: false))
            }
        }

        if let earlyInit = readAsset("src/content/early-init.js") {
            controller.addUserScript(WKUserScript(source: wrapForNewSIS(earlyInit), injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }

        let endScripts = [
            "src/core/settings.js",
            "src/core/account-client.js",
            "src/core/ai-client.js",
            "src/core/aia-direct-proposal.js",
            "src/core/asset-cache.js",
            "src/core/table-parser.js",
            "src/core/finance.js",
            "src/core/exporter.js",
            "src/charts/chart-engine.js",
            "src/features/login-enhancer.js",
            "src/features/creation-enhancer.js",
            "src/features/policy-review-enhancer.js",
            "src/features/account-center.js",
            "src/features/ai-advisor.js",
            "src/features/benefit-table-enhancer.js",
            "src/content/main.js"
        ]
        for jsPath in endScripts {
            if let js = readAsset(jsPath) {
                controller.addUserScript(WKUserScript(source: wrapForNewSIS(js), injectionTime: .atDocumentEnd, forMainFrameOnly: false))
            }
        }

        if let bridge = readAsset("src/content/my-proposals-bridge.js") {
            let conditionalBridge = """
            (function() {
              try {
                if (location.hostname.indexOf('aia.com.cn') === -1) return;
                if (location.pathname.toLowerCase().indexOf('myrecommendation') === -1) return;
              } catch (e) { return; }
              \(bridge)
            })();
            """
            controller.addUserScript(WKUserScript(source: conditionalBridge, injectionTime: .atDocumentEnd, forMainFrameOnly: false))
        }
    }

    static func presentPrint(for webView: WKWebView?, title: String? = nil) {
        guard UIPrintInteractionController.isPrintingAvailable, let webView = webView else { return }
        DispatchQueue.main.async {
            let printController = UIPrintInteractionController.shared
            let printInfo = UIPrintInfo(dictionary: nil)
            printInfo.outputType = .general
            let cleanTitle = (title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            printInfo.jobName = cleanTitle.isEmpty ? "WonderSIS 建议书" : cleanTitle
            printController.printInfo = printInfo
            printController.printFormatter = webView.viewPrintFormatter()

            if webView.window != nil {
                let rect = CGRect(x: webView.bounds.midX, y: max(44, webView.bounds.minY + 44), width: 1, height: 1)
                printController.present(from: rect, in: webView, animated: true, completionHandler: nil)
            } else {
                printController.present(animated: true, completionHandler: nil)
            }
        }
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
        private let navModel: AppNavigationModel
        var latestSettings: WonderSISSettings
        private weak var webView: WKWebView?
        private var observations: [NSKeyValueObservation] = []
        private var activeDownloads: [ObjectIdentifier: URL] = [:]

        init(navModel: AppNavigationModel, settings: WonderSISSettings) {
            self.navModel = navModel
            self.latestSettings = settings
        }

        func bind(webView: WKWebView) {
            self.webView = webView
            observations = [
                webView.observe(\.canGoBack, options: [.new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.navModel.canGoBack = wv.canGoBack }
                },
                webView.observe(\.canGoForward, options: [.new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.navModel.canGoForward = wv.canGoForward }
                },
                webView.observe(\.isLoading, options: [.new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.navModel.isLoading = wv.isLoading }
                },
                webView.observe(\.estimatedProgress, options: [.new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.navModel.progress = wv.estimatedProgress }
                },
                webView.observe(\.url, options: [.new]) { [weak self] wv, _ in
                    DispatchQueue.main.async { self?.navModel.currentURL = wv.url }
                }
            ]

            navModel.goBackAction = { [weak webView] in
                webView?.goBack()
            }
            navModel.goForwardAction = { [weak webView] in
                webView?.goForward()
            }
            navModel.reloadAction = { [weak webView] in
                guard let webView = webView else { return }
                if webView.isLoading { webView.stopLoading() }
                else { webView.reload() }
            }
            navModel.loadURLAction = { [weak webView] url in
                webView?.load(URLRequest(url: url))
            }
            navModel.syncSettingsAction = { [weak webView] updated in
                let json = updated.toJSONString()
                webView?.evaluateJavaScript("window.__wsSyncAppSettings && window.__wsSyncAppSettings(\(json));", completionHandler: nil)
            }
            navModel.reloadAssetsAction = { [weak self, weak webView] in
                guard let self = self, let webView = webView else { return }
                let ucc = webView.configuration.userContentController
                ucc.removeAllUserScripts()
                WebViewContainer.injectWonderSISScripts(into: ucc, settings: self.latestSettings)
                webView.reload()
            }
        }

        // MARK: - WKScriptMessageHandler (File Export / Share, Print & Policy Review)
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "wsPrint" {
                let body = message.body as? [String: Any]
                let title = body?["title"] as? String
                let targetWebView = message.webView ?? self.webView
                WebViewContainer.presentPrint(for: targetWebView, title: title)
                return
            }
            if message.name == "wsAccountSync",
               let body = message.body as? [String: Any],
               let action = body["action"] as? String {
                if action == "save",
                   let sessionObj = body["session"],
                   let jsonData = try? JSONSerialization.data(withJSONObject: sessionObj) {
                    UserDefaults.standard.set(jsonData, forKey: "ws_native_account_session")
                } else if action == "clear" {
                    UserDefaults.standard.removeObject(forKey: "ws_native_account_session")
                }
                return
            }

            if message.name == "wsExpressProducts",
               let body = message.body as? [String: Any],
               let action = body["action"] as? String,
               action == "save",
               let cacheObj = body["cache"],
               let jsonData = try? JSONSerialization.data(withJSONObject: cacheObj) {
                UserDefaults.standard.set(jsonData, forKey: "ws_native_express_products_cache")
                return
            }

            if message.name == "wsQuickProposal",
               let payloadObj = message.body as? [String: Any],
               let jsonData = try? JSONSerialization.data(withJSONObject: payloadObj),
               let jsonStr = String(data: jsonData, encoding: .utf8) {
                let encodedLiteral: String
                if let litData = try? JSONEncoder().encode(jsonStr),
                   let litStr = String(data: litData, encoding: .utf8) {
                    encodedLiteral = litStr
                } else {
                    encodedLiteral = "\"\""
                }
                DispatchQueue.main.async {
                    self.navModel.showPolicyReview = false
                    let injectScript = """
                    try {
                      localStorage.setItem('ws_poi_quick_proposal', \(encodedLiteral));
                      localStorage.removeItem('directData');
                    } catch (e) {}
                    """
                    self.webView?.evaluateJavaScript(injectScript) { _, _ in
                        if let expressURL = URL(string: "https://m.aia.com.cn/NewSIS/SIS/web/productModem/productModemIndex.html") {
                            self.navModel.loadURLAction?(expressURL)
                        }
                    }
                }
                return
            }

            if message.name == "wsPolicyReview",
               let body = message.body as? [String: Any],
               let action = body["action"] as? String {
                let hasLeftRail = body["hasLeftRail"] as? Bool ?? true
                DispatchQueue.main.async {
                    self.navModel.policyReviewHasLeftRail = hasLeftRail
                    self.navModel.showPolicyReview = (action == "open")
                }
                return
            }

            if message.name == "wsAccountCenter",
               let body = message.body as? [String: Any],
               let action = body["action"] as? String {
                let tab = (body["tab"] as? String) ?? "profile"
                DispatchQueue.main.async {
                    self.navModel.accountCenterTab = tab
                    self.navModel.showAccountCenter = (action == "open")
                }
                return
            }

            if message.name == "wsAppleIAP",
               let body = message.body as? [String: Any],
               let action = body["action"] as? String {
                let requestId = (body["requestId"] as? String) ?? ""
                weak var targetWebView = message.webView ?? self.webView

                func sendResult(_ payload: [String: Any]) {
                    var merged = payload
                    merged["requestId"] = requestId
                    guard let data = try? JSONSerialization.data(withJSONObject: merged),
                          let jsonStr = String(data: data, encoding: .utf8) else {
                        return
                    }
                    DispatchQueue.main.async {
                        targetWebView?.evaluateJavaScript("window.__wsOnAppleIAPResult && window.__wsOnAppleIAPResult(\(jsonStr));", completionHandler: nil)
                    }
                }

                if action == "finish", let txId = body["transactionId"] as? String, !txId.isEmpty {
                    Task {
                        await AppleIAPManager.shared.finishTransaction(transactionId: txId)
                    }
                    return
                }

                if action == "purchase", let productId = body["productId"] as? String, !productId.isEmpty {
                    Task {
                        let res = await AppleIAPManager.shared.purchase(productId: productId)
                        sendResult(res)
                    }
                    return
                }

                if action == "restore" {
                    Task {
                        let res = await AppleIAPManager.shared.restorePurchases()
                        sendResult(res)
                    }
                    return
                }

                sendResult(["ok": false, "error": "不支持的 Apple IAP 操作"])
                return
            }

            guard message.name == "wsDownload",
                  let body = message.body as? [String: Any],
                  let filename = body["filename"] as? String,
                  let b64 = body["base64"] as? String,
                  let data = Data(base64Encoded: b64) else {
                return
            }

            let safeName = filename.replacingOccurrences(of: "/", with: "_")
            let tempURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
            do {
                try data.write(to: tempURL, options: .atomic)
                DispatchQueue.main.async {
                    self.presentShareSheet(for: tempURL)
                }
            } catch {
                // Ignore write error
            }
        }

        private func presentShareSheet(for fileURL: URL) {
            guard let presenter = topViewController() else { return }
            let activity = UIActivityViewController(activityItems: [fileURL], applicationActivities: nil)
            if let pop = activity.popoverPresentationController {
                pop.sourceView = presenter.view
                pop.sourceRect = CGRect(x: presenter.view.bounds.maxX - 60, y: 60, width: 1, height: 1)
            }
            presenter.present(activity, animated: true)
        }

        // MARK: - WKUIDelegate (Alerts, Confirms, Target="_blank")
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            guard let presenter = topViewController() else {
                completionHandler()
                return
            }
            let alert = UIAlertController(title: "提示", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler() })
            presenter.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            guard let presenter = topViewController() else {
                completionHandler(false)
                return
            }
            let alert = UIAlertController(title: "确认", message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in completionHandler(true) })
            presenter.present(alert, animated: true)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            guard let presenter = topViewController() else {
                completionHandler(nil)
                return
            }
            let alert = UIAlertController(title: prompt, message: nil, preferredStyle: .alert)
            alert.addTextField { tf in tf.text = defaultText }
            alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(nil) })
            alert.addAction(UIAlertAction(title: "确定", style: .default) { _ in
                completionHandler(alert.textFields?.first?.text)
            })
            presenter.present(alert, animated: true)
        }

        // MARK: - WKNavigationDelegate & WKDownloadDelegate
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            if navigationAction.shouldPerformDownload {
                decisionHandler(.download)
                return
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
            if let httpResponse = navigationResponse.response as? HTTPURLResponse,
               let contentDisposition = httpResponse.value(forHTTPHeaderField: "Content-Disposition"),
               contentDisposition.lowercased().contains("attachment") {
                decisionHandler(.download)
                return
            }
            if !navigationResponse.canShowMIMEType {
                decisionHandler(.download)
                return
            }
            decisionHandler(.allow)
        }

        func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
            download.delegate = self
        }

        func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
            download.delegate = self
        }

        func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
            let safeName = suggestedFilename.isEmpty ? "WonderSIS-export.pdf" : suggestedFilename.replacingOccurrences(of: "/", with: "_")
            let destURL = FileManager.default.temporaryDirectory.appendingPathComponent(safeName)
            try? FileManager.default.removeItem(at: destURL)
            activeDownloads[ObjectIdentifier(download)] = destURL
            completionHandler(destURL)
        }

        func downloadDidFinish(_ download: WKDownload) {
            let key = ObjectIdentifier(download)
            if let fileURL = activeDownloads.removeValue(forKey: key) {
                DispatchQueue.main.async {
                    self.presentShareSheet(for: fileURL)
                }
            }
        }

        func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
            activeDownloads.removeValue(forKey: ObjectIdentifier(download))
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if navigationAction.targetFrame == nil {
                let popup = WKWebView(frame: .zero, configuration: configuration)
                popup.customUserAgent = WebViewContainer.desktopSafariUA
                popup.navigationDelegate = self
                popup.uiDelegate = self
                DispatchQueue.main.async {
                    self.navModel.popupWebView = WebPopupItem(webView: WKWebViewWrapperTarget(webView: popup))
                }
                return popup
            }
            return nil
        }

        func webViewDidClose(_ webView: WKWebView) {
            DispatchQueue.main.async {
                if let item = self.navModel.popupWebView,
                   let target = item.webView as? WKWebViewWrapperTarget,
                   target.webView === webView {
                    self.navModel.popupWebView = nil
                }
            }
        }

        private func topViewController() -> UIViewController? {
            let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            let keyWindow = scenes.flatMap { $0.windows }.first { $0.isKeyWindow }
            var vc = keyWindow?.rootViewController
            while let presented = vc?.presentedViewController {
                vc = presented
            }
            return vc
        }
    }
}

struct PopupWebSheet: View {
    let webView: WKWebView
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationView {
            RawWebView(webView: webView)
                .navigationTitle("预览窗口")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .navigationBarLeading) {
                        Button("关闭") { dismiss() }
                    }
                    ToolbarItem(placement: .navigationBarTrailing) {
                        HStack(spacing: 12) {
                            Button(action: {
                                WebViewContainer.presentPrint(for: webView, title: webView.title)
                            }) {
                                Image(systemName: "printer")
                            }
                            Button(action: { webView.reload() }) {
                                Image(systemName: "arrow.clockwise")
                            }
                        }
                    }
                }
        }
        .navigationViewStyle(.stack)
    }
}

private struct RawWebView: UIViewRepresentable {
    let webView: WKWebView
    func makeUIView(context: Context) -> WKWebView { webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

final class BundleAssetSchemeHandler: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqURL = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(NSError(domain: "WonderSISBundle", code: 400))
            return
        }
        let rawPath = reqURL.path
        let trimmed = rawPath.hasPrefix("/") ? String(rawPath.dropFirst()) : rawPath
        guard let data = ExtensionAssetStore.shared.readData(trimmed) else {
            urlSchemeTask.didFailWithError(NSError(domain: "WonderSISBundle", code: 404))
            return
        }

        let ext = (trimmed as NSString).pathExtension.lowercased()
        let mime = Self.mimeType(for: ext)
        let response = URLResponse(url: reqURL, mimeType: mime, expectedContentLength: data.count, textEncodingName: mime.hasPrefix("text/") || mime.contains("javascript") || mime.contains("json") ? "utf-8" : nil)
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private static func mimeType(for ext: String) -> String {
        switch ext {
        case "html": return "text/html"
        case "js", "mjs": return "application/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "svg": return "image/svg+xml"
        case "bcmap": return "application/octet-stream"
        default: return "application/octet-stream"
        }
    }
}

struct PolicyReviewWebView: UIViewRepresentable {
    @ObservedObject var navModel: AppNavigationModel

    func makeCoordinator() -> WebViewContainer.Coordinator {
        WebViewContainer.Coordinator(navModel: navModel, settings: WonderSISSettings.load())
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleAssetSchemeHandler(), forURLScheme: "wondersis-app")

        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "wsDownload")
        controller.add(context.coordinator, name: "wsAccountSync")
        controller.add(context.coordinator, name: "wsAccountCenter")
        controller.add(context.coordinator, name: "wsAppleIAP")
        controller.add(context.coordinator, name: "wsQuickProposal")
        if let savedSessionData = UserDefaults.standard.data(forKey: "ws_native_account_session"),
           let savedSessionJson = String(data: savedSessionData, encoding: .utf8) {
            let sessionInject = "window.__wsNativeAccountSession = \(savedSessionJson);"
            controller.addUserScript(WKUserScript(source: sessionInject, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        if let savedExpressData = UserDefaults.standard.data(forKey: "ws_native_express_products_cache"),
           let savedExpressJson = String(data: savedExpressData, encoding: .utf8) {
            let expressInject = "window.__wsNativeExpressProductsCache = \(savedExpressJson);"
            controller.addUserScript(WKUserScript(source: expressInject, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        let downloadBridge = """
        (function() {
          if (window.__wsPoiDownloadBridge) return;
          window.__wsPoiDownloadBridge = true;
          function sendBase64(filename, dataUrlOrBase64) {
            var idx = dataUrlOrBase64.indexOf(',');
            var b64 = idx !== -1 ? dataUrlOrBase64.slice(idx + 1) : dataUrlOrBase64;
            if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.wsDownload) {
              window.webkit.messageHandlers.wsDownload.postMessage({
                filename: filename || 'policy-review-export',
                base64: b64
              });
            }
          }
          var origClick = HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click = function() {
            try {
              var href = this.getAttribute('href') || this.href || '';
              var dl = this.getAttribute('download');
              if (dl && (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0)) {
                var filename = dl || 'policy-review-export';
                if (href.indexOf('data:') === 0) {
                  sendBase64(filename, href);
                  return;
                }
                fetch(href).then(function(r) { return r.blob(); }).then(function(blob) {
                  var reader = new FileReader();
                  reader.onloadend = function() {
                    if (typeof reader.result === 'string') {
                      sendBase64(filename, reader.result);
                    }
                  };
                  reader.readAsDataURL(blob);
                }).catch(function() {});
                return;
              }
            } catch (e) {}
            return origClick.apply(this, arguments);
          };
        })();
        """
        controller.addUserScript(WKUserScript(source: downloadBridge, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.userContentController = controller

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.backgroundColor = UIColor(red: 238/255, green: 242/255, blue: 246/255, alpha: 1)
        if let url = URL(string: "wondersis-app://bundle/src/poi/index.html?embed=1") {
            webView.load(URLRequest(url: url))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct AccountCenterWebView: UIViewRepresentable {
    @ObservedObject var navModel: AppNavigationModel

    func makeCoordinator() -> WebViewContainer.Coordinator {
        WebViewContainer.Coordinator(navModel: navModel, settings: WonderSISSettings.load())
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleAssetSchemeHandler(), forURLScheme: "wondersis-app")

        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "wsAccountSync")
        controller.add(context.coordinator, name: "wsAccountCenter")
        controller.add(context.coordinator, name: "wsAppleIAP")
        if let savedSessionData = UserDefaults.standard.data(forKey: "ws_native_account_session"),
           let savedSessionJson = String(data: savedSessionData, encoding: .utf8) {
            let sessionInject = "window.__wsNativeAccountSession = \(savedSessionJson);"
            controller.addUserScript(WKUserScript(source: sessionInject, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        config.userContentController = controller

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.backgroundColor = UIColor(red: 248/255, green: 250/255, blue: 252/255, alpha: 1)
        let allowed = CharacterSet.urlQueryAllowed
        let tab = navModel.accountCenterTab.addingPercentEncoding(withAllowedCharacters: allowed) ?? "profile"
        if let url = URL(string: "wondersis-app://bundle/src/account/index.html?tab=\(tab)") {
            webView.load(URLRequest(url: url))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
