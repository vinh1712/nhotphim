import type { CapacitorConfig } from "@capacitor/cli";

const DEFAULT_SITE_URL = "https://vinh1712.github.io/nhotphim/";

// URL app sẽ load. Workflow GitHub Actions truyền SITE_URL (và CAP_SERVER_URL
// để tương thích CLI). Có thể trỏ vào LAN dev server, ví dụ:
//   SITE_URL=http://192.168.1.20:3000/
const siteUrl = (
  process.env.SITE_URL ||
  process.env.CAP_SERVER_URL ||
  DEFAULT_SITE_URL
).trim();

const config: CapacitorConfig = {
  appId: process.env.APP_ID?.trim() || "com.nhotphim.app",
  appName: "Nhót Phim",
  webDir: "www",
  backgroundColor: "#0f111a",
  server: {
    // App là "vỏ" mở thẳng site. Mọi thay đổi phim/lỗi web phía server
    // đều có ngay, KHÔNG cần build lại IPA.
    url: siteUrl,
    // Cho phép http khi trỏ vào dev server trong LAN.
    cleartext: /^http:\/\//i.test(siteUrl),
    // Màn hình hiện khi mất mạng / không load được site.
    errorPath: "index.html",
  },
  ios: {
    // Để WebView tràn viền như Safari; safe-area do CSS env() của site lo.
    // "automatic" gây cộng inset 2 lần (WebView + env) → hở khoảng trống
    // dưới status bar khi cuộn.
    contentInset: "never",
    scrollEnabled: true,
    backgroundColor: "#0f111a",
    // Giảm menu long-press / preview link khiến app giống web nhúng.
    allowsLinkPreview: false,
    // Không giới hạn navigation (site có thể điều hướng sang host khác
    // cho OAuth, CDN, ...; link ngoài được mở bằng Safari qua patch native).
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
