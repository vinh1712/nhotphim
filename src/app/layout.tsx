import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LoadingOverlay } from "@/components/sites/chophim/LoadingOverlay";
import { LiveDataProvider } from "@/lib/live-data";
import { SKIP_OVERLAY_KEY } from "@/lib/overlay";
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_OG_IMAGE,
  SITE_OG_IMAGE_ALT,
  SITE_TAGLINE,
  SITE_URL,
} from "@/lib/site-meta";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Giống chophim: iOS tự chừa vùng tai thỏ (không dùng viewport-fit=cover)
  // và không tự phóng to trang khi focus vào ô tìm kiếm.
  maximumScale: 1,
  userScalable: false,
};

export const metadata: Metadata = {
  // Để Next dựng được URL tuyệt đối cho og:image/canonical (site chạy dưới /nhotphim).
  metadataBase: new URL(`${SITE_URL}/`),
  title: {
    default: `${SITE_NAME} - ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME} - ${SITE_TAGLINE}`,
  },
  applicationName: SITE_NAME,
  appleWebApp: {
    title: SITE_NAME,
    capable: true,
    statusBarStyle: "black-translucent",
  },
  description: SITE_DESCRIPTION,
  // Mặc định cho mọi trang; trang phim/category ghi đè bằng site-meta.
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "vi_VN",
    title: `${SITE_NAME} - ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: SITE_OG_IMAGE_ALT }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} - ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    images: [{ url: SITE_OG_IMAGE, alt: SITE_OG_IMAGE_ALT }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <head>
        {/* Overlay clone chophim hiện ở mọi lần tải lại trang thật (F5, mở tab
            lại, trình duyệt tự reload tab cũ). Chỉ bỏ qua khi trước đó người dùng
            bấm link nội bộ — static export nên lúc đó cũng là full reload. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var k=${JSON.stringify(
              SKIP_OVERLAY_KEY
            )},s=window.sessionStorage,m=Number(s.getItem(k)||0),n=performance.getEntriesByType('navigation')[0];if(m&&Date.now()-m<10000){document.documentElement.setAttribute('data-nhot-skip-overlay','1');try{s.removeItem(k)}catch(e){}}else if(n&&n.type==='back_forward'){document.documentElement.setAttribute('data-nhot-skip-overlay','1')}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col overflow-x-hidden pt-0 pt-[env(safe-area-inset-top)]">
        <LoadingOverlay />
        <LiveDataProvider>{children}</LiveDataProvider>
      </body>
    </html>
  );
}
