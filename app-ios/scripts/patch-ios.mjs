#!/usr/bin/env node
/**
 * Patch project iOS (Capacitor) trước khi build:
 *  - icon + splash riêng của Nhót Phim
 *  - Info.plist: cho phép media http trong WebView, tắt mã hoá khai báo, UI dark
 *  - version / build number từ biến môi trường
 *  - AppDelegate: audio của phim phát được khi bật công tắc im lặng
 *
 * Chạy: node scripts/patch-ios.mjs
 * Env:  SITE_URL, APP_VERSION, APP_BUILD, APP_NAME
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
const APP_NAME = process.env.APP_NAME?.trim() || "Nhót Phim";
const VERSION = (process.env.APP_VERSION?.trim() || "1.0.0").replace(
  /[^0-9.]/g,
  ""
);
const BUILD = (process.env.APP_BUILD?.trim() || "1").replace(/[^0-9]/g, "") || "1";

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

// ----------------------------------------------------------- Version / build
const pbxPath = path.join(IOS, "App", "App.xcodeproj", "project.pbxproj");
let pbx = read(pbxPath);
pbx = pbx
  .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${VERSION};`)
  .replace(
    /CURRENT_PROJECT_VERSION = [^;]+;/g,
    `CURRENT_PROJECT_VERSION = ${BUILD};`
  );
write(pbxPath, pbx);
ok(`version ${VERSION} (${BUILD})`);

// ------------------------------------------------- AppDelegate: audio session
const delegatePath = path.join(APP, "AppDelegate.swift");
let delegate = read(delegatePath);

if (!delegate.includes("NHOTPHIM_AUDIO_SESSION")) {
  delegate = delegate.replace(
    /import Capacitor\r?\n/,
    "import Capacitor\nimport AVFoundation\n"
  );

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

write(delegatePath, delegate);

// ------------------------------------------------------------------- Summary
console.log(
  `\n✓ Patch xong: ${APP_NAME} • ${SITE_URL} • v${VERSION} (${BUILD})`
);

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
