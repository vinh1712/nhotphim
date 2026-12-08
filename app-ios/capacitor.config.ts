import type { CapacitorConfig } from "@capacitor/cli";

// URL mà app sẽ load. Có thể override lúc build bằng biến môi trường
// CAP_SERVER_URL (workflow GitHub Actions truyền vào từ input "site_url").
const siteUrl =
  process.env.CAP_SERVER_URL?.trim() || "https://vinh1712.github.io/nhotphim/";

const config: CapacitorConfig = {
  appId: "com.nhotphim.app",
  appName: "Nhót Phim",
  webDir: "www",
  backgroundColor: "#0f111a",
  server: {
    // App là "vỏ" mở thẳng site. Mọi thay đổi phim/lỗi web phía server
    // đều có ngay, KHÔNG cần build lại IPA.
    url: siteUrl,
    cleartext: false,
    // Màn hình hiện khi mất mạng / không load được site.
    errorPath: "index.html",
  },
  ios: {
    // Để status bar chừa đúng vùng tai thỏ như Safari (style mặc định).
    contentInset: "automatic",
    backgroundColor: "#0f111a",
    // Không giới hạn navigation (site có thể điều hướng sang host khác
    // cho OAuth, CDN, ...; link ngoài được mở bằng Safari qua patch native).
    limitsNavigationsToAppBoundDomains: false,
  },
};

export default config;
