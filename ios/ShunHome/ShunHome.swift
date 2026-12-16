import SwiftUI
import WebKit
import LocalAuthentication
import UIKit
import PhotosUI
import Photos
import AVFoundation

@main
struct ShunHomeApp: App {
    var body: some Scene {
        WindowGroup { HomeScreen() }
    }
}

@MainActor
final class HomeSession: ObservableObject {
    static let home = URL(string: "https://shun-home-tai-0622.wisefjord32.chatgpt.site/home.html")!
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
        browser?.load(URLRequest(url: Self.home))
    }

    func showUpdates() {
        guard let web = browser, web.url?.scheme == "https",
              web.url?.host == Self.home.host else { return }
        web.evaluateJavaScript("typeof updatePanel === 'function' ? (updatePanel(), true) : false") { result, error in
            if error != nil || (result as? Bool) != true { web.reloadFromOrigin() }
        }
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
                ZStack {
                    HomeBrowser(session: session)
                    if session.failed {
                        VStack(spacing: 18) {
                            Image(systemName: "wifi.exclamationmark").font(.largeTitle)
                            Text("Chưa mở được Shun Home").font(.headline)
                            Text("Kiểm tra kết nối hoặc đăng nhập bằng Safari.").multilineTextAlignment(.center)
                            Button("Thử lại") { session.open() }.buttonStyle(.borderedProminent)
                            Button("Mở trong Safari") { openURL(HomeSession.home) }
                        }.padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(.systemBackground))
                    }
                }
                .overlay(alignment: .top) {
                    if session.loading {
                        ProgressView()
                            .progressViewStyle(.linear)
                            .allowsHitTesting(false)
                    }
                }
                .overlay(alignment: .bottomTrailing) {
                    VStack(alignment: .trailing, spacing: 8) {
                        if !session.lockMessage.isEmpty && !useLock {
                            Text(session.lockMessage)
                                .font(.caption)
                                .padding(8)
                                .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 10))
                        }
                        Menu {
                            Button("Quay lại") { session.browser?.goBack() }
                                .disabled(!session.canGoBack)
                            Button("Trang chính") { session.open() }
                            Button("Cập nhật ứng dụng") { session.showUpdates() }
                            Button("Tải lại") { session.browser?.reloadFromOrigin() }
                            Button("Mở trong Safari") { openURL(HomeSession.home) }
                            if useLock {
                                Button("Khóa ngay") { session.lock() }
                                Button("Tắt khóa ứng dụng") { useLock = false }
                            } else {
                                Button("Bật khóa ứng dụng") { session.verify(enabling: true) }
                            }
                        } label: {
                            Image(systemName: "ellipsis")
                                .font(.system(size: 18, weight: .semibold))
                                .frame(width: 44, height: 44)
                                .background(.regularMaterial, in: Circle())
                                .contentShape(Circle())
                        }
                        .accessibilityLabel("Tùy chọn ứng dụng iOS")
                    }
                    .padding(.trailing, 14)
                    .padding(.bottom, 82)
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
        let build = Int(Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "") ?? 0
        if build > 0, let host = HomeSession.home.host {
            let source = """
            if (location.origin === "https://\(host)") {
                Object.defineProperty(window, "ShunHomeNative", { value: Object.freeze({ build: \(build), receiptPicker: true }) });
            }
            """
            config.userContentController.addUserScript(WKUserScript(
                source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        config.userContentController.add(context.coordinator, name: "shunExport")
        config.userContentController.add(context.coordinator, name: "shunReceiptPhoto")
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.uiDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = true
        session.browser = web
        web.load(URLRequest(url: HomeSession.home))
        return web
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    static func dismantleUIView(_ web: WKWebView, coordinator: Delegate) {
        web.configuration.userContentController.removeScriptMessageHandler(forName: "shunExport")
        web.configuration.userContentController.removeScriptMessageHandler(forName: "shunReceiptPhoto")
        web.stopLoading()
    }

    @MainActor final class Delegate: NSObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, PHPickerViewControllerDelegate, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let session: HomeSession
        private var pendingReceiptPick: (id: String, mode: String)?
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
        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
            guard let host = presenter(webView) else { completionHandler(nil); return }
            let alert = UIAlertController(title: frame.securityOrigin.host, message: prompt, preferredStyle: .alert)
            alert.addTextField { $0.text = defaultText }
            alert.addAction(UIAlertAction(title: "Hủy", style: .cancel) { _ in completionHandler(nil) })
            alert.addAction(UIAlertAction(title: "Lưu", style: .default) { [weak alert] _ in completionHandler(alert?.textFields?.first?.text) })
            host.present(alert, animated: true)
        }
        private func sendReceiptPhoto(id: String, mode: String, image: UIImage? = nil, error: String? = nil) {
            guard pendingReceiptPick?.id == id else { return }
            pendingReceiptPick = nil
            guard let web = session.browser, web.url?.scheme == "https",
                  web.url?.host == HomeSession.home.host else { return }
            var payload: [String: String] = ["id": id, "mode": mode]
            if let error {
                payload["error"] = error
            } else if let image, image.size.width > 0, image.size.height > 0 {
                let pixelWidth = image.size.width * image.scale
                let pixelHeight = image.size.height * image.scale
                let scale = min(1, 3000 / max(pixelWidth, pixelHeight))
                let size = CGSize(width: max(1, pixelWidth * scale), height: max(1, pixelHeight * scale))
                let format = UIGraphicsImageRendererFormat()
                format.scale = 1
                format.opaque = true
                let normalized = UIGraphicsImageRenderer(size: size, format: format).image { context in
                    context.cgContext.setFillColor(UIColor.white.cgColor)
                    context.cgContext.fill(CGRect(origin: .zero, size: size))
                    image.draw(in: CGRect(origin: .zero, size: size))
                }
                var encoded: Data?
                for quality in [CGFloat(0.94), 0.85, 0.7, 0.5] {
                    if let data = normalized.jpegData(compressionQuality: quality), data.count <= 4_400_000 {
                        encoded = data
                        break
                    }
                }
                if let encoded { payload["base64"] = encoded.base64EncodedString() }
                else { payload["error"] = "image" }
            } else {
                payload["error"] = "image"
            }
            // The trusted page receives only the image explicitly chosen by the user.
            guard let data = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: data, encoding: .utf8) else { return }
            web.evaluateJavaScript("window.shunReceiveReceiptPhoto?.(" + json + ")")
        }

        private func beginReceiptPick(_ message: WKScriptMessage) {
            guard message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.host == HomeSession.home.host,
                  message.frameInfo.securityOrigin.protocol == "https",
                  let body = message.body as? [String: String],
                  let id = body["id"], !id.isEmpty, id.count <= 80,
                  let mode = body["mode"], ["camera", "photo"].contains(mode),
                  pendingReceiptPick == nil,
                  let web = session.browser, web.url?.host == HomeSession.home.host,
                  web.url?.scheme == "https" else { return }
            pendingReceiptPick = (id, mode)
            guard let host = presenter(web) else {
                sendReceiptPhoto(id: id, mode: mode, error: "unavailable")
                return
            }
            if mode == "photo" {
                var config = PHPickerConfiguration(photoLibrary: .shared())
                config.filter = .images
                config.selectionLimit = 1
                config.preferredAssetRepresentationMode = .compatible
                let picker = PHPickerViewController(configuration: config)
                picker.delegate = self
                host.present(picker, animated: true)
                return
            }
            let authorization = AVCaptureDevice.authorizationStatus(for: .video)
            guard UIImagePickerController.isSourceTypeAvailable(.camera),
                  authorization != .denied, authorization != .restricted else {
                sendReceiptPhoto(id: id, mode: mode, error: "camera")
                return
            }
            let picker = UIImagePickerController()
            picker.sourceType = .camera
            if UIImagePickerController.isCameraDeviceAvailable(.rear) { picker.cameraDevice = .rear }
            picker.cameraCaptureMode = .photo
            picker.allowsEditing = false
            picker.delegate = self
            picker.modalPresentationStyle = .fullScreen
            host.present(picker, animated: true)
        }

        func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
            picker.dismiss(animated: true)
            guard let request = pendingReceiptPick, request.mode == "photo" else { return }
            guard let provider = results.first?.itemProvider else {
                sendReceiptPhoto(id: request.id, mode: request.mode, error: "cancelled")
                return
            }
            guard provider.canLoadObject(ofClass: UIImage.self) else {
                sendReceiptPhoto(id: request.id, mode: request.mode, error: "image")
                return
            }
            provider.loadObject(ofClass: UIImage.self) { [weak self] object, error in
                Task { @MainActor in
                    self?.sendReceiptPhoto(id: request.id, mode: request.mode,
                                           image: object as? UIImage, error: error == nil ? nil : "image")
                }
            }
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            picker.dismiss(animated: true)
            if let request = pendingReceiptPick {
                sendReceiptPhoto(id: request.id, mode: request.mode, error: "cancelled")
            }
        }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            picker.dismiss(animated: true)
            if let request = pendingReceiptPick {
                sendReceiptPhoto(id: request.id, mode: request.mode, image: info[.originalImage] as? UIImage)
            }
        }

        func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
            if message.name == "shunReceiptPhoto" { beginReceiptPick(message); return }
            guard message.name == "shunExport", message.frameInfo.isMainFrame,
                  message.frameInfo.securityOrigin.host == HomeSession.home.host,
                  message.frameInfo.securityOrigin.protocol == "https",
                  let text = message.body as? String, let web = session.browser,
                  let host = presenter(web), let data = text.data(using: .utf8),
                  data.count < 6000000 else { return }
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
