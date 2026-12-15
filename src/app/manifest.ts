import type { MetadataRoute } from "next";
import { withBasePath } from "@/lib/base-path";

// output: "export" yêu cầu route metadata khai báo tĩnh.
export const dynamic = "force-static";

/**
 * Manifest cho PWA: Chrome Android / iOS "Thêm vào màn hình chính" sẽ dùng
 * icon và tên trong file này. Icon do scripts/make-icons.mjs sinh ra.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nhót Phim - Phim hay chín hết cả mùa",
    short_name: "Nhót Phim",
    description:
      "Nhót Phim - Phim hay chín hết cả mùa. Trang xem phim online chất lượng cao miễn phí Vietsub, thuyết minh, lồng tiếng full HD.",
    start_url: withBasePath("/"),
    scope: withBasePath("/"),
    display: "standalone",
    orientation: "portrait",
    background_color: "#0f111a",
    theme_color: "#0f111a",
    icons: [
      {
        src: withBasePath("/icons/icon-192.png"),
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: withBasePath("/icons/icon-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: withBasePath("/icons/icon-maskable-512.png"),
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
