#!/usr/bin/env node
/**
 * Patch project iOS (Capacitor) trước khi build:
 *  - icon + splash riêng của Nhót Phim
 *  - Info.plist: media http trong WebView, Local Network (dev LAN), status bar
 *    sáng trên nền tối, cờ NHDevMode
 *  - bundle id / version / build number từ biến môi trường
 *  - LaunchScreen: nền tối, ảnh không bị kéo giãn
 *  - Main.storyboard: dùng NHBridgeViewController (PiP, tắt data detector,
 *    tắt pinch zoom, link ngoài mở bằng SFSafariViewController trong app)
 *  - AppDelegate: audio của phim phát được khi bật công tắc im lặng
 *  - Trang offline: thay URL site + version vào bản copy trong app bundle
 *
 * Chạy: node scripts/patch-ios.mjs
 * Env:  SITE_URL, APP_ID, APP_NAME, APP_VERSION, APP_BUILD, NH_DEV
 *
 * Script idempotent: chạy nhiều lần không nhân đôi thay đổi.
 * Chỉ sửa file trong ios/ — muốn đổi native code lâu dài thì sửa thẳng ios/.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IOS = path.join(ROOT, "ios");
const APP = path.join(IOS, "App", "App");

const SITE_URL =
  process.env.SITE_URL?.trim() || "https://vinh1712.github.io/nhotphim/";
const APP_ID = (process.env.APP_ID?.trim() || "com.nhotphim.app").replace(
  /[^A-Za-z0-9.-]/g,
  ""
);
const APP_NAME = process.env.APP_NAME?.trim() || "Nhót Phim";
const VERSION = (process.env.APP_VERSION?.trim() || "1.0.0").replace(
  /[^0-9.]/g,
  ""
);
const BUILD = (process.env.APP_BUILD?.trim() || "1").replace(/[^0-9]/g, "") || "1";
const DEV = /^(1|true|yes|on)$/i.test(process.env.NH_DEV?.trim() || "");

if (!fs.existsSync(path.join(IOS, "App", "App.xcodeproj"))) {
  fail("Chưa có project iOS. Chạy `npx cap add ios` trước.");
}

const xml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// ---------------------------------------------------------------- Info.plist
const plistPath = path.join(APP, "Info.plist");
let plist = read(plistPath);

plist = setScalar(plist, "CFBundleDisplayName", `<string>${xml(APP_NAME)}</string>`);
plist = setScalar(plist, "CFBundleDevelopmentRegion", "<string>vi</string>");
plist = setScalar(plist, "UIUserInterfaceStyle", "<string>Dark</string>");
plist = setScalar(plist, "ITSAppUsesNonExemptEncryption", "<false/>");
plist = setScalar(
  plist,
  "NSAppTransportSecurity",
  [
    "<dict>",
    "\t\t<key>NSAllowsArbitraryLoadsInWebContent</key>",
    "\t\t<true/>",
    "\t</dict>",
  ].join("\n\t")
);
// iOS 14+ hỏi quyền Local Network khi WebView gọi IP trong LAN (dev server).
plist = setScalar(
  plist,
  "NSLocalNetworkUsageDescription",
  `<string>${xml(
    "Nhót Phim cần truy cập mạng nội bộ khi bạn trỏ app vào máy chủ phát triển."
  )}</string>`
);
// Status bar sáng (giờ/pin trắng) trên nền tối, cố định theo plist.
plist = setScalar(plist, "UIStatusBarStyle", "<string>UIStatusBarStyleLightContent</string>");
plist = setScalar(plist, "UIViewControllerBasedStatusBarAppearance", "<false/>");
plist = setScalar(plist, "NHDevMode", DEV ? "<true/>" : "<false/>");

write(plistPath, plist);

// --------------------------------------------------------------------- Icon
const iconSrc = path.join(ROOT, "resources", "icon-1024.png");
const appIcon = path.join(
  APP,
  "Assets.xcassets",
  "AppIcon.appiconset",
  "AppIcon-512@2x.png"
);
if (fs.existsSync(iconSrc)) {
  fs.copyFileSync(iconSrc, appIcon);
  ok(`icon → ${path.relative(ROOT, appIcon)}`);
} else {
  warn("Không thấy resources/icon-1024.png — giữ icon mặc định.");
}

// -------------------------------------------------------------------- Splash
const splashSrc = path.join(ROOT, "resources", "splash-2732x2732.png");
const splashDir = path.join(APP, "Assets.xcassets", "Splash.imageset");
if (fs.existsSync(splashSrc) && fs.existsSync(splashDir)) {
  for (const f of [
    "splash-2732x2732.png",
    "splash-2732x2732-1.png",
    "splash-2732x2732-2.png",
  ]) {
    fs.copyFileSync(splashSrc, path.join(splashDir, f));
  }
  ok("splash → Splash.imageset");
}

// ------------------------------------------------- Bundle id / version / build
const pbxPath = path.join(IOS, "App", "App.xcodeproj", "project.pbxproj");
let pbx = read(pbxPath);
pbx = pbx
  .replace(
    /PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g,
    `PRODUCT_BUNDLE_IDENTIFIER = ${APP_ID};`
  )
  .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${VERSION};`)
  .replace(
    /CURRENT_PROJECT_VERSION = [^;]+;/g,
    `CURRENT_PROJECT_VERSION = ${BUILD};`
  );
write(pbxPath, pbx);
ok(`${APP_ID} • version ${VERSION} (${BUILD})`);

// --------------------------------------------------------- LaunchScreen (tối)
const launchPath = path.join(APP, "Base.lproj", "LaunchScreen.storyboard");
let launch = read(launchPath);
launch = launch
  // Ảnh splash là ảnh vuông full-bleed: aspectFit để không bị cắt hai bên.
  .replace(/contentMode="scaleAspectFill"/g, 'contentMode="scaleAspectFit"')
  // Nền launch screen trùng màu app → không nháy trắng khi mở.
  .replace(
    /<color key="backgroundColor" systemColor="systemBackgroundColor"\/>/,
    '<color key="backgroundColor" red="0.058823529411764705" green="0.06666666666666667" blue="0.10196078431372549" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>'
  );
write(launchPath, launch);

// ------------------------------------------ Main.storyboard → bridge riêng
const mainPath = path.join(APP, "Base.lproj", "Main.storyboard");
let mainSb = read(mainPath);
mainSb = mainSb.replace(
  /customClass="CAPBridgeViewController"\s+customModule="Capacitor"/,
  'customClass="NHBridgeViewController" customModule="App" customModuleProvider="target"'
);
write(mainPath, mainSb);
ok(
  mainSb.includes("NHBridgeViewController")
    ? "Main.storyboard → NHBridgeViewController"
    : "! Main.storyboard chưa đổi được class (kiểm tra tay)"
);

// ------------------------------------------------------------- AppDelegate
const delegatePath = path.join(APP, "AppDelegate.swift");
let delegate = read(delegatePath);

delegate = addImport(delegate, "AVFoundation");
delegate = addImport(delegate, "WebKit");
delegate = addImport(delegate, "SafariServices");

// Audio: phim vẫn có tiếng khi bật công tắc im lặng.
if (!delegate.includes("NHOTPHIM_AUDIO_SESSION")) {
  const marker = "// Override point for customization after application launch.";
  if (delegate.includes(marker)) {
    delegate = delegate.replace(
      marker,
      `${marker}
        // NHOTPHIM_AUDIO_SESSION: phim vẫn có tiếng khi bật công tắc im lặng.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .moviePlayback, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)`
    );
    ok("AppDelegate → AVAudioSession playback");
  } else {
    warn("Không tìm thấy điểm chèn trong AppDelegate.swift — bỏ qua audio session.");
  }
}

// Dev: xoá cache web mỗi lần mở để thấy code mới ngay.
if (!delegate.includes("NHOTPHIM_DEV_CACHE")) {
  const marker = "// Override point for customization after application launch.";
  if (delegate.includes(marker)) {
    delegate = delegate.replace(
      marker,
      `${marker}
        // NHOTPHIM_DEV_CACHE: bản dev xoá cache (không xoá cookie/localStorage).
        if Bundle.main.object(forInfoDictionaryKey: "NHDevMode") as? Bool == true {
            URLCache.shared.removeAllCachedResponses()
            let cacheTypes: Set<String> = [
                WKWebsiteDataTypeDiskCache,
                WKWebsiteDataTypeMemoryCache,
                WKWebsiteDataTypeOfflineWebApplicationCache
            ]
            WKWebsiteDataStore.default().removeData(ofTypes: cacheTypes, modifiedSince: .distantPast) {}
        }`
    );
    ok("AppDelegate → dev cache clear");
  }
}

if (!delegate.includes("NHOTPHIM_BRIDGE")) {
  delegate += `

// ---------------------------------------------------------------------------
// NHOTPHIM_BRIDGE: tuỳ biến WebView của app.
//  - PiP + airplay cho video, tắt data detector (số điện thoại thành link)
//  - tắt pinch zoom ở tầng native
//  - link target="_blank" mở SFSafariViewController trong app (giữ ngữ cảnh)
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

class NHBridgeViewController: CAPBridgeViewController {
    private var nhUIDelegate: NHUIDelegateProxy?

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let config = super.webViewConfiguration(for: instanceConfiguration)
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.allowsAirPlayForMediaPlayback = true
        // Không tự biến số điện thoại / địa chỉ thành link bấm được.
        config.dataDetectorTypes = []
        return config
    }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()

        // Tắt pinch zoom (site đã khoá user-scalable, đây là lớp thứ hai).
        webView?.scrollView.pinchGestureRecognizer?.isEnabled = false

        // Link ngoài mở trong app bằng Safari View Controller.
        if let current = webView?.uiDelegate, !(current is NHUIDelegateProxy) {
            let proxy = NHUIDelegateProxy()
            proxy.forward = current
            nhUIDelegate = proxy
            webView?.uiDelegate = proxy
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        view.window?.backgroundColor = UIColor(red: 0.0588, green: 0.0667, blue: 0.1019, alpha: 1.0)
    }
}
`;
  ok("AppDelegate → NHBridgeViewController (PiP, zoom, link ngoài)");
}

write(delegatePath, delegate);

// ------------------------------------------------- Trang offline trong bundle
patchOfflinePage();

// ------------------------------------------------------------------- Summary
console.log(
  `\n✓ Patch xong: ${APP_NAME} • ${APP_ID} • ${SITE_URL} • v${VERSION} (${BUILD})${
    DEV ? " • DEV" : ""
  }`
);
if (/^http:\/\//i.test(SITE_URL)) {
  console.log("  • URL http:// → nhớ bật quyền Local Network trên iPhone khi mở app.");
}

// ------------------------------------------------------------------- Helpers
function read(p) {
  return fs.readFileSync(p, "utf8");
}
function write(p, s) {
  fs.writeFileSync(p, s, "utf8");
}
function ok(msg) {
  console.log(`  • ${msg}`);
}
function warn(msg) {
  console.warn(`  ! ${msg}`);
}
function fail(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

/** Thêm import nếu chưa có, chèn ngay sau `import Capacitor`. */
function addImport(source, moduleName) {
  const line = `import ${moduleName}`;
  if (source.includes(line)) return source;
  return source.replace(/(import Capacitor\r?\n)/, `$1${line}\n`);
}

/** Thay URL/version vào trang offline đã được `cap sync` copy vào app bundle. */
function patchOfflinePage() {
  const target = path.join(APP, "public", "index.html");
  if (!fs.existsSync(target)) {
    warn("Chưa có ios/App/App/public/index.html — chạy `npx cap sync ios` trước.");
    return;
  }
  let html = read(target);
  const before = html;
  html = html
    .replace(/__SITE_URL__/g, SITE_URL)
    .replace(/__APP_VERSION__/g, `${VERSION} (${BUILD})`);
  if (html !== before) {
    write(target, html);
    ok("trang offline → URL + version");
  }
}

/** Thay value của key trong plist; nếu chưa có thì chèn trước </dict> cuối. */
function setScalar(source, key, valueXml) {
  const block = `<key>${key}</key>`;
  const idx = source.indexOf(block);

  if (idx !== -1) {
    // value nằm ngay sau key, kết thúc ở </string>, </dict>, <true/> hoặc <false/>
    const after = source.slice(idx + block.length);
    const m = after.match(
      /^(\s*)(<(string|dict)>[\s\S]*?<\/\3>|<true\s*\/>|<false\s*\/>)/
    );
    if (m) {
      const start = idx + block.length;
      const end = start + m[0].length;
      return (
        source.slice(0, start) +
        "\n\t" +
        valueXml +
        source.slice(end)
      );
    }
    // fallback: key tồn tại nhưng value lạ → không sửa, tránh làm hỏng plist
    return source;
  }

  const close = source.lastIndexOf("</dict>");
  if (close === -1) return source;
  return (
    source.slice(0, close) +
    `\t${block}\n\t${valueXml}\n` +
    source.slice(close)
  );
}
