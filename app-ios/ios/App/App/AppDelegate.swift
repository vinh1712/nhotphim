import UIKit
import Capacitor
import QuartzCore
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
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // NHOTPHIM_LIFECYCLE_RESIGN_BEGIN
        (window?.rootViewController as? NHBridgeViewController)?.nhPauseMedia()
        // NHOTPHIM_LIFECYCLE_RESIGN_END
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
    // Cửa sổ fullscreen mà WebKit tạo riêng cho video. Ghi lại lúc nó hiện/biến
    // mất để biết chắc lúc rời app có đang full màn hay không (iOS có thể đóng
    // cửa sổ này ngay trước khi thu video sang PiP).
    private var nhFSWindow: UIWindow?
    private var nhFSGoneAt: CFTimeInterval = 0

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

        // WebKit tạo UIWindow riêng cho video full màn. Ghi mốc lúc cửa sổ đó
        // hiện/biến mất — đây là tín hiệu native đúng thời điểm, không bị lệch
        // như đọc trạng thái fullscreen lúc app đã bắt đầu vào background.
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(nhFullscreenWindowDidShow(_:)),
            name: UIWindow.didBecomeVisibleNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(nhFullscreenWindowDidHide(_:)),
            name: UIWindow.didBecomeHiddenNotification,
            object: nil
        )
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        view.window?.backgroundColor = nhBackground
        nhApplySafeArea(nil)
        nhInstallMediaTracker()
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
          window.__nhFS=false;
          window.__nhFSAt=0;
          window.__nhFSEndAt=0;
          window.__nhPiPResume=null;
          window.__nhPiPResumeAt=0;
          var isV=function(el){return !!el&&el.tagName==='VIDEO';};
          var playBack=function(v){
            if(!v||!v.paused||v.ended)return;
            try{var p=v.play();if(p&&p.catch)p.catch(function(){});}catch(e){}
          };
          // Chỉ xoá cờ "vừa full màn" khi chắc chắn đã về xem thường: trang
          // đang hiện, không còn PiP, không còn video nào fullscreen.
          var clearFSIfInline=function(){
            setTimeout(function(){
              try{
                if(document.visibilityState!=='visible')return;
                if(document.pictureInPictureElement)return;
                var m=document.querySelectorAll('video');
                for(var i=0;i<m.length;i++){if(m[i].webkitDisplayingFullscreen)return;}
                window.__nhFS=false;
              }catch(e){}
            },700);
          };
          document.addEventListener('webkitbeginfullscreen',function(e){
            if(!isV(e.target))return;
            window.__nhFS=true;
            window.__nhFSAt=Date.now();
          },true);
          document.addEventListener('webkitendfullscreen',function(e){
            if(!isV(e.target))return;
            window.__nhFSEndAt=Date.now();
            // Khi rời app, sự kiện này cũng bắn ra (iOS thoát fullscreen để
            // chuyển PiP). Lúc đó trang đã/đang ẩn nên KHÔNG xoá cờ.
            if(document.visibilityState==='visible')clearFSIfInline();
          },true);
          document.addEventListener('enterpictureinpicture',function(e){
            var v=e.target;
            if(!isV(v))return;
            window.__nhPiPResume=null;
            // Full màn → PiP: iOS có thể pause đúng lúc dựng cửa sổ nổi.
            if(!window.__nhFS)return;
            setTimeout(function(){
              try{
                if(document.pictureInPictureElement===v&&v.paused&&!v.ended)playBack(v);
              }catch(e){}
            },500);
          },true);
          var tryResume=function(){
            var v=window.__nhPiPResume;
            if(!v||document.visibilityState!=='visible')return;
            // Chỉ tự phát lại khi vừa rời PiP trong ~2s (bấm "về app"),
            // không phát lại nếu người dùng đóng PiP rồi mở app sau đó.
            var fresh=Date.now()-(window.__nhPiPResumeAt||0)<2000;
            window.__nhPiPResume=null;
            if(!fresh)return;
            playBack(v);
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
            if(document.visibilityState==='visible'){
              clearFSIfInline();
              setTimeout(tryResume,300);
            }
          });
          return true;
        })()
        """
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: - Fullscreen / rời app

    /// Cửa sổ fullscreen của WebKit: UIWindow level thường, rootViewController
    /// là UIViewController trần (không phải CAPBridgeViewController của app).
    private func nhIsFullscreenUIWindow(_ window: UIWindow?) -> Bool {
        guard let window = window, window !== view.window, !window.isHidden else { return false }
        guard window.windowLevel == .normal else { return false }
        guard let root = window.rootViewController else { return false }
        if type(of: root) == UIViewController.self { return true }
        return String(describing: type(of: root)).contains("FullScreen")
    }

    @objc private func nhFullscreenWindowDidShow(_ note: Notification) {
        guard let window = note.object as? UIWindow, nhIsFullscreenUIWindow(window) else { return }
        nhFSWindow = window
    }

    @objc private func nhFullscreenWindowDidHide(_ note: Notification) {
        guard let window = note.object as? UIWindow else { return }
        if nhFSWindow === window {
            nhFSWindow = nil
            nhFSGoneAt = CACurrentMediaTime()
        }
    }

    /// Đang full màn, hoặc vừa thoát fullscreen trong ~2 giây. iOS thoát
    /// fullscreen để bàn giao video cho PiP ngay trước khi app vào background,
    /// nên "vừa thoát" cũng phải coi là full màn.
    private func nhIsFullscreenRecent() -> Bool {
        if let window = nhFSWindow, !window.isHidden { return true }
        if nhFSGoneAt > 0, CACurrentMediaTime() - nhFSGoneAt < 2.0 { return true }
        if let webView = webView, let window = webView.window, window !== view.window { return true }
        if let webView = webView {
            if nhBool(webView, "_isInFullscreen") { return true }
        }
        if let scene = view.window?.windowScene {
            for window in scene.windows where nhIsFullscreenUIWindow(window) { return true }
        }
        return false
    }

    /// Đọc cờ private của WKWebView (_isInFullscreen) nếu bản iOS này có.
    private func nhBool(_ object: NSObject, _ key: String) -> Bool {
        guard object.responds(to: NSSelectorFromString(key)) else { return false }
        return (object.value(forKey: key) as? Bool) ?? false
    }

    /// Rời app (đã vào background): chỉ dừng khi đang xem thường.
    /// - Đang full màn / vừa thoát fullscreen để chuyển PiP → không đụng gì.
    /// - Xem thường → pause toàn bộ media (kể cả PiP iOS tự bật) để dừng hẳn.
    func nhPauseMedia() {
        guard let webView = webView else { return }
        if nhIsFullscreenRecent() { return }

        let detect = """
        (function(){try{
          if(window.__nhFS)return 'keep';
          var m=document.querySelectorAll('video'),i,v,playing=false,fs=false;
          for(i=0;i<m.length;i++){v=m[i];
            if(v.webkitDisplayingFullscreen)fs=true;
            if(!v.paused&&!v.ended)playing=true;
          }
          if(fs)return 'keep';
          var now=Date.now(),end=window.__nhFSEndAt||0;
          if(window.__nhFSAt&&end&&now-end<1500)return 'keep';
          if(playing||document.pictureInPictureElement)return 'inline';
        }catch(e){return 'keep';}
        return 'idle';})()
        """
        let task = UIApplication.shared.beginBackgroundTask(withName: "nh-pause-media")
        webView.evaluateJavaScript(detect) { [weak self] result, error in
            defer { UIApplication.shared.endBackgroundTask(task) }
            guard let self = self, error == nil else { return }
            guard (result as? String) == "inline" else { return }
            // Kiểm tra native lần cuối: iOS có thể vừa dựng cửa sổ PiP.
            if self.nhIsFullscreenRecent() { return }
            let pauseJs = """
            (function(){try{
              var m=document.querySelectorAll('video,audio');
              for(var i=0;i<m.length;i++){try{m[i].pause()}catch(e){}}
            }catch(e){}})()
            """
            webView.evaluateJavaScript(pauseJs, completionHandler: nil)
            if #available(iOS 15.0, *) {
                webView.pauseAllMediaPlayback(completionHandler: nil)
            }
        }
    }
}
