import UIKit
import WebKit

/// Mostra l'app web inclusa nel pacchetto. Il motore gira in WebKit perché su iOS
/// è l'unico posto dove il codice può essere compilato al volo, e serve velocità.
final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private let store = SaveStore()
    private let haptic = UIImpactFeedbackGenerator(style: .light)
    private var web: WKWebView!
    private var ready = false

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Guscio")

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(store: store), forURLScheme: BundleSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(WeakHandler(self), name: "gettone")

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        haptic.prepare()
        loadLibrary()
    }

    private func loadLibrary() {
        web.load(URLRequest(url: URL(string: "\(BundleSchemeHandler.scheme)://localhost/index.html")!))
    }

    // MARK: File in arrivo da altre app

    func receive(_ urls: [URL]) {
        guard !urls.isEmpty else { return }
        store.addToInbox(urls)
        if ready { openInbox() }
    }

    private func openInbox() {
        guard !store.inbox.isEmpty else { return }
        // Durante una partita aspetta: i file si aggiungono al ritorno nella raccolta
        web.evaluateJavaScript("window.gtOpen && (window.gtOpen(), true)", completionHandler: nil)
    }

    // MARK: Messaggi dall'app web

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["t"] as? String else { return }
        switch type {
        case "haptic":
            haptic.impactOccurred(intensity: 0.7)
            haptic.prepare()
        case "ready":
            ready = true
            openInbox()
        case "play":
            UIApplication.shared.isIdleTimerDisabled = (body["on"] as? Bool) ?? false
        case "save":
            guard let key = body["key"] as? String,
                  let text = body["data"] as? String,
                  let data = Data(base64Encoded: text) else { return }
            store.write(key: key, data: data, time: (body["ts"] as? Double) ?? 0)
        case "inboxDone":
            store.clearInbox()
        default:
            break
        }
    }

    // MARK: WebKit

    /// iOS può chiudere il processo web se la memoria finisce: si torna alla raccolta.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false
        loadLibrary()
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = navigationAction.request.url?.scheme ?? ""
        decisionHandler([BundleSchemeHandler.scheme, "blob", "about"].contains(scheme) ? .allow : .cancel)
    }

    // MARK: Schermo

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .all }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    /// Il primo tocco sui bordi va al gioco, non al sistema.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override var prefersStatusBarHidden: Bool { view.bounds.width > view.bounds.height }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: { _ in self.setNeedsStatusBarAppearanceUpdate() })
    }
}

/// WKUserContentController trattiene il gestore: questo evita il ciclo di riferimenti.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    private weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
