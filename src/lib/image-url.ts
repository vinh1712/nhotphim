/**
 * Ảnh phim (backdrop / logo / poster / avatar) cũ được admin lưu trên
 * Supabase Storage. CDN ảnh mới `img.nhotphim.online` phục vụ cùng đường dẫn
 * (`/backdrops/...`, `/logos/...`) nhưng nhanh hơn nhiều và cache immutable,
 * nên mọi URL cũ phải được đổi sang CDN trước khi render.
 */
export const IMAGE_CDN_BASE = "https://img.nhotphim.online/";
export const LEGACY_STORAGE_IMAGE_PREFIX =
  "https://tlbumpjugtltznzuwqwt.supabase.co/storage/v1/object/public/images/";

/** Đổi URL ảnh Supabase cũ sang CDN mới; URL khác (CDN nguồn, base64...) giữ nguyên. */
export function imageUrl(value: unknown): string {
  if (value == null) return "";
  const s = String(value).trim();
  if (!s) return "";
  if (s.startsWith(LEGACY_STORAGE_IMAGE_PREFIX)) {
    return IMAGE_CDN_BASE + s.slice(LEGACY_STORAGE_IMAGE_PREFIX.length);
  }
  return s;
}
