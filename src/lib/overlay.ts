/** Tab nằm im quá lâu rồi quay lại thì phát lại đúng overlay clone chophim
 *  trong lúc lớp dữ liệu sống refresh. */
export const SHOW_LOADING_EVENT = "nhotphim:show-loading";
export const WAKE_REFRESH_MS = 60_000;

/** Bấm logo/link về trang chủ: giữ overlay clone chophim cho tới khi ảnh hero
 *  tải xong (window.load), nhưng luôn đủ lâu để người dùng thấy màn load —
 *  kể cả khi trang đã load xong trước lúc React hydrate. */
export const HOME_LOADER_KEY = "nhotphim:home-loader:v1";
export const HOME_LOADER_ATTR = "data-nhot-home-loader";
export const HOME_LOADER_MIN_MS = 900;

/** Chờ dữ liệu sống tối đa trước khi gỡ overlay (mạng quá chậm). */
export const LIVE_READY_MAX_MS = 8000;

export function markHomeNavigation(): void {
  try {
    window.sessionStorage.setItem(HOME_LOADER_KEY, String(Date.now()));
  } catch {
    /* không dùng được storage thì overlay vẫn hiện như bình thường */
  }
}
