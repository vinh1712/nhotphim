import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LoadingOverlay } from "@/components/sites/chophim/LoadingOverlay";
import { withBasePath } from "@/lib/base-path";
import { LiveDataProvider } from "@/lib/live-data";
import { HOME_LOADER_ATTR, HOME_LOADER_KEY } from "@/lib/overlay";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Giống chophim: iOS tự chừa vùng tai thỏ (không dùng viewport-fit=cover)
  // và không tự phóng to trang khi focus vào ô tìm kiếm.
  maximumScale: 1,
  userScalable: false,
  // Thanh địa chỉ Chrome Android / Safari iOS đổi màu theo tông nền site.
  themeColor: "#0f111a",
};

export const metadata: Metadata = {
  title: {
    default: "Nhót Phim - Phim hay chín hết cả mùa",
    template: "%s | Nhót Phim - Phim hay chín hết cả mùa",
  },
  applicationName: "Nhót Phim",
  appleWebApp: {
    title: "Nhót Phim",
    capable: true,
    statusBarStyle: "black-translucent",
  },
  description:
    "Nhót Phim - Phim hay chín hết cả mùa. Trang xem phim online chất lượng cao miễn phí Vietsub, thuyết minh, lồng tiếng full HD.",
  // Icon thanh địa chỉ (tab desktop + thanh địa chỉ mobile) và icon khi thêm
  // vào màn hình chính. File icon do scripts/make-icons.mjs sinh ra.
  manifest: withBasePath("/manifest.webmanifest"),
  icons: {
    icon: [
      { url: withBasePath("/favicon.ico"), sizes: "16x16 32x32 48x48", type: "image/x-icon" },
      { url: withBasePath("/favicon-32.png"), sizes: "32x32", type: "image/png" },
      { url: withBasePath("/favicon-16.png"), sizes: "16x16", type: "image/png" },
      { url: withBasePath("/icons/icon-192.png"), sizes: "192x192", type: "image/png" },
      { url: withBasePath("/icons/icon-512.png"), sizes: "512x512", type: "image/png" },
    ],
    shortcut: withBasePath("/favicon.ico"),
    apple: [
      {
        url: withBasePath("/apple-touch-icon.png"),
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        {/* Ảnh hero/logo phim giờ tải từ CDN ảnh mới — mở kết nối sớm để ảnh đầu tiên không phải chờ DNS/TLS. */}
        <link rel="preconnect" href="https://img.nhotphim.online" />
        {/* Bấm logo/link về trang chủ: head script gắn cờ để overlay giữ đủ lâu
            cho ảnh hero vẽ xong. Các lần tải trang khác vẫn hiện overlay bình
            thường (overlay chờ dữ liệu sống nên không lộ bản tĩnh cũ). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var hk=${JSON.stringify(
              HOME_LOADER_KEY
            )},s=window.sessionStorage,hm=Number(s.getItem(hk)||0);if(hm&&Date.now()-hm<10000){document.documentElement.setAttribute(${JSON.stringify(
              HOME_LOADER_ATTR
            )},'1');try{s.removeItem(hk)}catch(e){}}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col overflow-x-hidden pt-0 pt-[env(safe-area-inset-top)]">
        <LiveDataProvider>
          {/* Overlay phải nằm trong provider: nó chờ dữ liệu sống sẵn sàng
              (useLiveReady) để không lộ bản tĩnh cũ. */}
          <LoadingOverlay />
          {children}
        </LiveDataProvider>
      </body>
    </html>
  );
}
