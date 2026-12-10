import type { Metadata } from "next";
import { basePath } from "./base-path";

/** Thông tin dùng chung cho thẻ <meta>: link chia sẻ trên Facebook/Zalo/Telegram… */
export const SITE_NAME = "Nhót Phim";
export const SITE_TAGLINE = "Phim hay chín hết cả mùa";
export const SITE_DESCRIPTION =
  "Nhót Phim - Phim hay chín hết cả mùa. Trang xem phim online chất lượng cao miễn phí Vietsub, thuyết minh, lồng tiếng full HD.";

/** Origin thật của site (không kèm basePath). Đổi bằng NEXT_PUBLIC_SITE_ORIGIN khi host tên miền riêng. */
const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_ORIGIN ?? "https://vinh1712.github.io").replace(/\/+$/, "");

/** URL gốc đầy đủ, đã kèm basePath (/nhotphim khi chạy GitHub Pages). */
export const SITE_URL = `${SITE_ORIGIN}${basePath}`;

/** Ảnh mặc định cho mọi link chia sẻ (1200×630, nằm trong public/brand). */
export const SITE_OG_IMAGE = `${SITE_URL}/brand/og-nhotphim.jpg`;
export const SITE_OG_IMAGE_ALT = "Nhót Phim - Phim hay chín hết cả mùa";

/** Rút gọn mô tả phim thành 1 dòng vừa đủ cho thẻ xem trước. */
export function trimDescription(text: string, max = 200): string {
  const clean = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Metadata Open Graph/Twitter cho một trang bất kỳ (dùng ảnh banner của site). */
export function pageMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description?: string;
  path: string;
}): Metadata {
  const desc = trimDescription(description || SITE_DESCRIPTION);
  const url = `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  return {
    title,
    description: desc,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "vi_VN",
      url,
      title,
      description: desc,
      images: [{ url: SITE_OG_IMAGE, width: 1200, height: 630, alt: SITE_OG_IMAGE_ALT }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: desc,
      images: [{ url: SITE_OG_IMAGE, alt: SITE_OG_IMAGE_ALT }],
    },
  };
}

type MovieMetaInput = {
  slug: string;
  title: string;
  origin?: string | null;
  year?: number | null;
  description?: string | null;
  backdrop?: string | null;
  poster?: string | null;
  type?: string | null;
};

/**
 * Metadata cho trang phim (chi tiết hoặc xem).
 * Ảnh xem trước ưu tiên backdrop (ngang, hợp card), thiếu thì dùng poster dọc,
 * cuối cùng mới rơi về banner của site.
 */
export function movieMetadata(
  movie: MovieMetaInput,
  { watch = false }: { watch?: boolean } = {}
): Metadata {
  const title = [
    `${watch ? "Xem " : ""}${movie.title}`,
    movie.origin ? `(${movie.origin})` : null,
    movie.year ? `- ${movie.year}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const description =
    trimDescription(movie.description || "") || `Xem phim ${movie.title} online miễn phí tại ${SITE_NAME}.`;
  const url = `${SITE_URL}/${watch ? "xem" : "phim"}/${movie.slug}/`;
  const image = movie.backdrop || movie.poster || SITE_OG_IMAGE;
  const isDefaultImage = image === SITE_OG_IMAGE;
  const imageMeta = isDefaultImage
    ? { url: image, width: 1200, height: 630, alt: SITE_OG_IMAGE_ALT }
    : { url: image, alt: movie.title };

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: movie.type === "movie" ? "video.movie" : "video.tv_show",
      siteName: SITE_NAME,
      locale: "vi_VN",
      url,
      title,
      description,
      images: [imageMeta],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: movie.title }],
    },
  };
}
