import SwiftUI
import WebKit
import LocalAuthentication
import UIKit

@main
struct ShunHomeApp: App {
    var body: some Scene {
        WindowGroup { HomeScreen() }
    }
}

@MainActor
final class HomeSession: ObservableObject {
    static let home = URL(string: "https://shun-home-tai-0622.wisefjord32.chatgpt.site/home.html")!
    static let local = Bundle.main.url(forResource: "home", withExtension: "html", subdirectory: "Offline")!
    @Published var failed = false
    @Published var loading = true
    @Published var unlocked = false
    @Published var lockMessage = ""
    @Published var canGoBack = false
    weak var browser: WKWebView?
    private var pending: LAContext?

    func open() {
        failed = false
        loading = true
        browser?.loadFileURL(Self.local, allowingReadAccessTo: Self.local.deletingLastPathComponent())
    }

    func openCloud() {
        failed = false
        loading = true
        browser?.load(URLRequest(url: Self.home))
    }

    func lock() {
        pending?.invalidate()
        pending = nil
        unlocked = false
    }

    func verify(enabling: Bool = false) {
        if pending != nil { return }
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            lockMessage = "Hãy thiết lập mã khóa trên iPhone để dùng chức năng này."
            return
        }
        pending = context
        Task { @MainActor in
            defer { if pending === context { pending = nil } }
            do {
                let ok = try await context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Mở kho và tài chính Shun Home")
                guard ok, pending === context else { return }
                unlocked = true
                if enabling { UserDefaults.standard.set(true, forKey: "homeLock") }
            } catch {
                if pending === context { lockMessage = "Chưa xác thực. Bạn có thể thử lại." }
            }
        }
    }
}

struct HomeScreen: View {
    @StateObject private var session = HomeSession()
    @AppStorage("homeLock") private var useLock = false
    @Environment(\.scenePhase) private var phase
    @Environment(\.openURL) private var openURL
    var body: some View {
        ZStack {
            Color(red: 0.93, green: 0.96, blue: 1).ignoresSafeArea()
            VStack(spacing: 0) {
                HStack {
                    Button { session.browser?.goBack() } label: { Image(systemName: "chevron.backward") }
                        .disabled(!session.canGoBack).accessibilityLabel("Quay lại")
                    Spacer()
                    Label("Shun Home", systemImage: "house.fill").font(.subheadline.bold())
                    Spacer()
                    Menu {
                        Button("Kho trên iPhone") { session.open() }
                        Button("Kho Web · cần đăng nhập") { session.openCloud() }
                        Button("Tải lại") { session.browser?.reload() }
                        Button("Mở trong Safari") { openURL(HomeSession.home) }
                        if useLock {
                            Button("Khóa ngay") { session.lock() }
                            Button("Tắt khóa ứng dụng") { useLock = false }
                        } else {
                            Button("Bật khóa ứng dụng") { session.verify(enabling: true) }
                        }
                    } label: { Image(systemName: "ellipsis.circle").font(.title3) }
                    .accessibilityLabel("Tùy chọn")
                }.padding(.horizontal, 18).frame(height: 42)
                if session.loading { ProgressView().progressViewStyle(.linear) }
                if !session.lockMessage.isEmpty && !useLock { Text(session.lockMessage).font(.caption) }
                ZStack {
                    HomeBrowser(session: session)
                    if session.failed {
                        VStack(spacing: 18) {
                            Image(systemName: "wifi.exclamationmark").font(.largeTitle)
                            Text("Chưa mở được Shun Home").font(.headline)
                            Text("Mở lại kho trên iPhone hoặc kiểm tra mạng nếu đang dùng kho Web.").multilineTextAlignment(.center)
                            Button("Thử lại") { session.open() }.buttonStyle(.borderedProminent)
                            Button("Mở trong Safari") { openURL(HomeSession.home) }
                        }.padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(.systemBackground))
                    }
                }
            }.accessibilityHidden(useLock && !session.unlocked)
            if (useLock && !session.unlocked) || phase != .active {
                VStack(spacing: 20) {
                    Image(systemName: "lock.shield.fill").font(.system(size: 54)).foregroundStyle(.blue)
                    Text("Shun Home").font(.title.bold())
                    if phase == .active {
                        Button("Mở khóa") { session.verify() }.buttonStyle(.borderedProminent)
                        Text(session.lockMessage).font(.caption)
                    }
                }.frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(.systemBackground)).ignoresSafeArea()
            }
        }.preferredColorScheme(.light)
        .onChange(of: phase) { state in
            if state == .background && useLock { session.lock() }
        }
    }
}

struct HomeBrowser: UIViewRepresentable {
    let session: HomeSession
    func makeCoordinator() -> Delegate { Delegate(session) }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.userContentController.add(context.coordinator, name: "shunExport")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        session.browser = web
        web.loadFileURL(HomeSession.local, allowingReadAccessTo: HomeSession.local.deletingLastPathComponent())
        return web
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    static func dismantleUIView(_ web: WKWebView, coordinator: Delegate) {
        web.configuration.userContentController.removeScriptMessageHandler(forName: "shunExport")
        web.stopLoading()
    }

    @MainActor final class Delegate: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
        let session: HomeSession
        init(_ session: HomeSession) { self.session = session }
        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            session.loading = true
        }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            session.canGoBack = webView.canGoBack
            session.loading = false
            session.failed = false
        }
        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            if (error as NSError).code == NSURLErrorCancelled { return }
            session.failed = true
            session.loading = false
        }
        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            self.webView(webView, didFailProvisionalNavigation: navigation, withError: error)
        }
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url, url.scheme == "https" {
                if url.host == HomeSession.home.host { webView.load(action.request) }
                else { UIApplication.shared.open(url) }
            }
            return nil
        }
        private func presenter(_ web: WKWebView) -> UIViewController? {
            guard let root = web.window?.rootViewController, root.presentedViewController == nil else { return nil }
            return root
        }
        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            guard let host = presenter(webView) else { completionHandler(); return }
            let alert = UIAlertController(title: frame.securityOrigin.host, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Đóng", style: .default) { _ in completionHandler() })
            host.present(alert, animated: true)
        }
        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            guard let host = presenter(webView) else { completionHandler(false); return }
            let alert = UIAlertController(title: frame.securityOrigin.host, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "Hủy", style: .cancel) { _ in completionHandler(false) })
            alert.addAction(UIAlertAction(title: "Đồng ý", style: .default) { _ in completionHandler(true) })
            host.present(alert, animated: true)
        }
        private func isLocal(_ web: WKWebView, _ frame: WKFrameInfo) -> Bool {
            guard frame.isMainFrame, let url = web.url ?? frame.request.url, url.isFileURL else { return false }
            return url.standardizedFileURL.path == HomeSession.local.standardizedFileURL.path
        }

        // A synchronous response lets the UI report a failed write before confirming a bill.
        private func store(_ command: String, _ value: String?) -> String? {
            let pieces = command.split(separator: ".")
            guard pieces.count == 3, pieces[0] == "shun",
                  ["smart", "shun-real1"].contains(String(pieces[2])) else { return nil }
            do {
                let folder = try FileManager.default.url(for: .applicationSupportDirectory,
                    in: .userDomainMask, appropriateFor: nil, create: true)
                let file = folder.appendingPathComponent(String(pieces[2]) + ".json")
                if pieces[1] == "read" {
                    if !FileManager.default.fileExists(atPath: file.path) { return "" }
                    return try String(contentsOf: file, encoding: .utf8)
                }
                guard pieces[1] == "write", let data = value?.data(using: .utf8) else { return nil }
                if pieces[2] == "shun-real1" {
                    guard let db = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                          db["stock"] is [Any], db["logs"] is [Any] else { return nil }
                }
                try data.write(to: file, options: [.atomic, .completeFileProtection])
                return "ok"
            } catch { return nil }
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            if prompt.hasPrefix("shun.") {
                completionHandler(isLocal(webView, frame) ? store(prompt, defaultText) : nil)
                return
            }
            guard let host = presenter(webView) else { completionHandler(nil); return }
            let alert = UIAlertController(title: frame.securityOrigin.host, message: prompt, preferredStyle: .alert)
            alert.addTextField { $0.text = defaultText }
            alert.addAction(UIAlertAction(title: "Hủy", style: .cancel) { _ in completionHandler(nil) })
            alert.addAction(UIAlertAction(title: "Lưu", style: .default) { [weak alert] _ in completionHandler(alert?.textFields?.first?.text) })
            host.present(alert, animated: true)
        }
        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            guard message.name == "shunExport", message.frameInfo.isMainFrame,
                  let web = session.browser,
                  isLocal(web, message.frameInfo) || (message.frameInfo.securityOrigin.host == HomeSession.home.host && message.frameInfo.securityOrigin.protocol == "https"),
                  let text = message.body as? String,
                  let host = presenter(web), let data = text.data(using: .utf8),
                  data.count > 0 else { return }
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("ShunHome-\(UUID().uuidString).json")
            do {
                try data.write(to: file, options: [.atomic, .completeFileProtection])
                let share = UIActivityViewController(activityItems: [file], applicationActivities: nil)
                share.popoverPresentationController?.sourceView = web
                share.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
                share.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: file) }
                host.present(share, animated: true)
            } catch {
                let warning = UIAlertController(title: "Không thể xuất dữ liệu", message: error.localizedDescription, preferredStyle: .alert)
                warning.addAction(UIAlertAction(title: "Đóng", style: .default))
                host.present(warning, animated: true)
            }
        }
    }
}
