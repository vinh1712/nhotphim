import UIKit
import Capacitor
import SafariServices
import WebKit
import AVFoundation

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Override point for customization after application launch.
        // NHOTPHIM_DEV_CACHE: bản dev xoá cache (không xoá cookie/localStorage).
        if Bundle.main.object(forInfoDictionaryKey: "NHDevMode") as? Bool == true {
            URLCache.shared.removeAllCachedResponses()
            let cacheTypes: Set<String> = [
                WKWebsiteDataTypeDiskCache,
                WKWebsiteDataTypeMemoryCache,
                WKWebsiteDataTypeOfflineWebApplicationCache
            ]
            WKWebsiteDataStore.default().removeData(ofTypes: cacheTypes, modifiedSince: .distantPast) {}
        }
        // NHOTPHIM_AUDIO_SESSION: phim vẫn có tiếng khi bật công tắc im lặng.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)
        return true
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // NHOTPHIM_LIFECYCLE_RESIGN_BEGIN
        (window?.rootViewController as? NHBridgeViewController)?.nhPauseMedia()
        // NHOTPHIM_LIFECYCLE_RESIGN_END
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}


// ---------------------------------------------------------------------------
// NHOTPHIM_BRIDGE: tuỳ biến WebView của app.
//  - safe-area shim: contentInset "never" làm WebView không tự chừa tai thỏ,
//    nên đệm body/header bằng safeAreaInsets native (giống Safari)
//  - chặn kéo ngang cả trang, tắt pinch zoom
//  - PiP: full màn + đang phát → thu vào cửa sổ nổi khi rời app; xem thường
//    hoặc đang tắt → dừng hẳn (giữ AirPlay)
//  - link target="_blank" mở SFSafariViewController trong app
//  - màn load do web tự lo (không chèn màn load native)
// ---------------------------------------------------------------------------
final class NHUIDelegateProxy: NSObject, WKUIDelegate {
    weak var forward: WKUIDelegate?

    override func responds(to aSelector: Selector!) -> Bool {
        if super.responds(to: aSelector) { return true }
        return forward?.responds(to: aSelector) ?? false
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if let forward = forward, forward.responds(to: aSelector) { return forward }
        return super.forwardingTarget(for: aSelector)
    }

    func webView(_ webView: WKWebView,
                 createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        guard let url = navigationAction.request.url else { return nil }
        let scheme = url.scheme?.lowercased() ?? ""
        if (scheme == "http" || scheme == "https"),
           let host = webView.window?.rootViewController {
            var top = host
            while let presented = top.presentedViewController { top = presented }
            let safari = SFSafariViewController(url: url)
            safari.preferredControlTintColor = UIColor(red: 0.96, green: 0.73, blue: 0.23, alpha: 1.0)
            safari.dismissButtonStyle = .close
            top.present(safari, animated: true)
            return nil
        }
        // Scheme khác (tg://, mailto:, ...) → để Capacitor mở app tương ứng.
        return forward?.webView?(webView, createWebViewWith: configuration, for: navigationAction, windowFeatures: windowFeatures)
    }
}

/// Chuyển tiếp WKNavigationDelegate và báo các mốc commit/finish/fail.
final class NHNavigationDelegateProxy: NSObject, WKNavigationDelegate {
    weak var forward: WKNavigationDelegate?
    var onCommit: (() -> Void)?
    var onFinish: (() -> Void)?
    var onFail: (() -> Void)?

    override func responds(to aSelector: Selector!) -> Bool {
        if super.responds(to: aSelector) { return true }
        return forward?.responds(to: aSelector) ?? false
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if let forward = forward, forward.responds(to: aSelector) { return forward }
        return super.forwardingTarget(for: aSelector)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        onCommit?()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        onFinish?()
        forward?.webView?(webView, didFinish: navigation)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        onFail?()
        forward?.webView?(webView, didFail: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        onFail?()
        forward?.webView?(webView, didFailProvisionalNavigation: navigation, withError: error)
    }
}

class NHBridgeViewController: CAPBridgeViewController {
    private var nhUIDelegate: NHUIDelegateProxy?
    private var nhNavDelegate: NHNavigationDelegateProxy?
    private let nhBackground = UIColor(red: 15.0 / 255.0, green: 17.0 / 255.0, blue: 26.0 / 255.0, alpha: 1.0)

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let config = super.webViewConfiguration(for: instanceConfiguration)
        config.allowsInlineMediaPlayback = true
        // Cho phép PiP: khi đang xem full màn mà rời app, iOS thu phim vào cửa sổ
        // nổi. (Xem thường thì app tự pause — xem nhPauseMedia.)
        config.allowsPictureInPictureMediaPlayback = true
        config.allowsAirPlayForMediaPlayback = true
        // Không tự biến số điện thoại / địa chỉ thành link bấm được.
        config.dataDetectorTypes = []
        return config
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let webView = webView else { return }

        // Tắt pinch zoom + kéo ngang cả trang (landscape hay bị trượt sang bên).
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        webView.scrollView.alwaysBounceHorizontal = false
        webView.scrollView.isDirectionalLockEnabled = true
        webView.scrollView.showsHorizontalScrollIndicator = false
        webView.allowsBackForwardNavigationGestures = false

        // Nền tối cho WebView để lúc chuyển trang không nháy trắng.
        webView.isOpaque = false
        webView.backgroundColor = nhBackground
        webView.scrollView.backgroundColor = nhBackground

        // Link ngoài mở trong app bằng Safari View Controller.
        if let current = webView.uiDelegate, !(current is NHUIDelegateProxy) {
            let proxy = NHUIDelegateProxy()
            proxy.forward = current
            nhUIDelegate = proxy
            webView.uiDelegate = proxy
        }

        // Theo dõi điều hướng để đệm safe-area lại sau mỗi lần tải trang.
        if let current = webView.navigationDelegate, !(current is NHNavigationDelegateProxy) {
            let proxy = NHNavigationDelegateProxy()
            proxy.forward = current
            proxy.onCommit = { [weak self] in self?.nhHandleCommit() }
            proxy.onFinish = { [weak self] in self?.nhHandleFinish() }
            proxy.onFail = { [weak self] in self?.nhHandleFail() }
            nhNavDelegate = proxy
            webView.navigationDelegate = proxy
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        view.window?.backgroundColor = nhBackground
        nhApplySafeArea(nil)
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        nhApplySafeArea(nil)
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.nhApplySafeArea(nil)
        }
    }

    // MARK: - Điều hướng

    private func nhHandleCommit() {
        // Trang bắt đầu vẽ: đệm safe-area trước khi người dùng thấy nội dung.
        nhApplySafeArea(nil)
        nhInstallMediaTracker()
    }

    private func nhHandleFinish() {
        nhApplySafeArea(nil)
        nhInstallMediaTracker()
    }

    private func nhHandleFail() {
        // Capacitor sẽ tự mở trang offline; chỉ cần đệm lại safe-area.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            self?.nhApplySafeArea(nil)
        }
    }

    // MARK: - Safe-area

    /// Đệm body + header.fixed bằng safeAreaInsets native khi env() = 0
    /// (contentInset "never" tắt cơ chế safe-area của WebKit).
    private func nhApplySafeArea(_ completion: ((Bool) -> Void)?) {
        guard let webView = webView else {
            completion?(false)
            return
        }
        let insets = nhInsets()
        let js = """
        (function(){try{
          var d=document.documentElement;
          var s=d.style;
          s.setProperty('--nh-safe-top','\(insets.top)px');
          s.setProperty('--nh-safe-left','\(insets.left)px');
          s.setProperty('--nh-safe-right','\(insets.right)px');
          s.setProperty('--nh-safe-bottom','\(insets.bottom)px');
          if(!document.getElementById('nh-safe-style')){
            var st=document.createElement('style');
            st.id='nh-safe-style';
            st.textContent='html{background-color:#0f111a;}'+
              'body{padding-top:var(--nh-safe-top,0px)!important;padding-left:var(--nh-safe-left,0px)!important;padding-right:var(--nh-safe-right,0px)!important;padding-bottom:var(--nh-safe-bottom,0px)!important;}'+
              'header.fixed{padding-top:var(--nh-safe-top,0px)!important;padding-left:var(--nh-safe-left,0px)!important;padding-right:var(--nh-safe-right,0px)!important;}'+
              'html,body{overflow-x:hidden!important;}';
            (document.head||d).appendChild(st);
          }
        }catch(e){} return true;})()
        """
        webView.evaluateJavaScript(js) { _, error in
            completion?(error == nil)
        }
    }

    private func nhInsets() -> UIEdgeInsets {
        if let window = view.window {
            return window.safeAreaInsets
        }
        if let window = UIApplication.shared.windows.first {
            return window.safeAreaInsets
        }
        return view.safeAreaInsets
    }

    // MARK: - Media

    /// Theo dõi full màn / PiP của <video> để lúc rời app biết có nên dừng hay
    /// để iOS thu vào cửa sổ nổi. Listener gắn ở document (capture) nên video
    /// được thêm sau (HLS) vẫn bắt được.
    private func nhInstallMediaTracker() {
        guard let webView = webView else { return }
        let js = """
        (function(){
          if(window.__nhMediaTrack)return true;
          window.__nhMediaTrack=true;
          window.__nhFSAt=0;
          window.__nhFSEndAt=0;
          window.__nhPiPResume=null;
          window.__nhPiPResumeAt=0;
          var isV=function(el){return !!el&&el.tagName==='VIDEO';};
          var markFS=function(e){
            if(!isV(e.target))return;
            if(e.type==='webkitbeginfullscreen')window.__nhFSAt=Date.now();
            else window.__nhFSEndAt=Date.now();
          };
          document.addEventListener('webkitbeginfullscreen',markFS,true);
          document.addEventListener('webkitendfullscreen',markFS,true);
          document.addEventListener('enterpictureinpicture',function(){
            window.__nhPiPResume=null;
          },true);
          var tryResume=function(){
            var v=window.__nhPiPResume;
            if(!v||document.visibilityState!=='visible')return;
            // Chỉ tự phát lại khi vừa rời PiP trong ~2s (bấm "về app"),
            // không phát lại nếu người dùng đóng PiP rồi mở app sau đó.
            var fresh=Date.now()-(window.__nhPiPResumeAt||0)<2000;
            window.__nhPiPResume=null;
            if(!fresh)return;
            if(v.paused&&!v.ended){try{var p=v.play();if(p&&p.catch)p.catch(function(){});}catch(e){}}
          };
          document.addEventListener('leavepictureinpicture',function(e){
            var v=e.target;
            if(!isV(v)||v.paused||v.ended)return;
            // Rời PiP bằng nút "về app": iOS đôi khi pause video → tự phát lại.
            window.__nhPiPResume=v;
            window.__nhPiPResumeAt=Date.now();
            setTimeout(tryResume,250);
          },true);
          document.addEventListener('visibilitychange',function(){
            if(document.visibilityState==='visible')setTimeout(tryResume,300);
          });
          return true;
        })()
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    /// Rời app: vừa xem full màn (kể cả iOS vừa thoát fullscreen để thu PiP)
    /// hoặc đang PiP thì để iOS thu vào cửa sổ nổi, không pause. Còn lại
    /// (đang tắt / xem thường) thì dừng hẳn.
    func nhPauseMedia() {
        guard let webView = webView else {
            nhDeactivateAudio()
            return
        }
        let detect = """
        (function(){try{
          if(document.pictureInPictureElement)return 'pip';
          var m=document.querySelectorAll('video'),i,v;
          for(i=0;i<m.length;i++){v=m[i];
            if(v.webkitDisplayingFullscreen&&!v.paused&&!v.ended)return 'fullscreen';
          }
          var now=Date.now(),fs=window.__nhFSAt||0,end=window.__nhFSEndAt||0;
          if(fs&&(fs>=end||now-end<600)){
            for(i=0;i<m.length;i++){v=m[i];
              if(!v.paused&&!v.ended)return 'fullscreen';
            }
          }
        }catch(e){}return 'inline';})()
        """
        webView.evaluateJavaScript(detect) { [weak self] result, _ in
            guard let self = self else { return }
            let mode = result as? String ?? "inline"
            if mode == "fullscreen" || mode == "pip" {
                // Giữ audio session để PiP/fullscreen tiếp tục có tiếng.
                self.nhActivateAudio()
                return
            }
            webView.evaluateJavaScript(
                "(function(){var m=document.querySelectorAll('video,audio');for(var i=0;i<m.length;i++){try{m[i].pause()}catch(e){}}})()",
                completionHandler: nil
            )
            if #available(iOS 15.0, *) {
                webView.pauseAllMediaPlayback(completionHandler: { [weak self] in
                    self?.nhDeactivateAudio()
                })
            } else {
                self.nhDeactivateAudio()
            }
        }
    }

    func nhActivateAudio() {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)
    }

    private func nhDeactivateAudio() {
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
