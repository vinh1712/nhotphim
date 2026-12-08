# Nhót Phim — app iOS (sideload, không cần App Store)

Đây là **vỏ native mỏng** (Capacitor 7 + WKWebView) mở thẳng site
`https://vinh1712.github.io/nhotphim/`. Toàn bộ phim, dữ liệu, giao diện vẫn nằm
trên web, nên:

- **Thêm phim / sửa lỗi web / đổi giao diện → KHÔNG cần build lại IPA.**
  Chỉ cần deploy web (push `main`), mở app là thấy ngay.
- **Chỉ build lại IPA khi** đổi icon, tên app, bundle id, hoặc thêm tính năng native.

IPA được build **unsigned** trên GitHub Actions (macOS), sau đó ký bằng Apple ID
cá nhân (miễn phí) trên Windows bằng Sideloadly.

---

## 1. Build IPA

1. Push thư mục này lên GitHub (repo `vinh1712/nhotphim`).
2. Vào **Actions → Build iOS IPA (unsigned) → Run workflow**.
3. Chờ ~5–10 phút, tải artifact **NhotPhim-ipa** ở cuối trang chạy.
4. Giải nén được `NhotPhim-unsigned.ipa`.

Tham số khi chạy workflow:

| Input | Mặc định | Ý nghĩa |
|---|---|---|
| `site_url` | `https://vinh1712.github.io/nhotphim/` | URL app mở |
| `version` | `1.0.0` | Version hiển thị |
| `build` | số lần chạy | Build number |
| `app_name` | `Nhót Phim` | Tên dưới icon |

---

## 2. Cài lên iPhone bằng Sideloadly (Windows, Apple ID free)

Chuẩn bị:

- **Apple Devices** (Microsoft Store) hoặc iTunes — để có driver iPhone.
- **Sideloadly** — tải ở <https://sideloadly.io>.
- Cáp USB, iPhone đã Trust This Computer.

Các bước:

1. Cắm iPhone, mở Sideloadly.
2. Kéo file `NhotPhim-unsigned.ipa` vào ô IPA.
3. Nhập **Apple ID** (email) vào ô Apple account → **Start**.
4. Nhập mật khẩu; nếu có 2FA thì nhập mã 6 số khi Sideloadly hỏi.
5. Trên iPhone: **Settings → General → VPN & Device Management** →
   chọn Apple ID của bạn → **Trust**.
6. iOS 16 trở lên: **Settings → Privacy & Security → Developer Mode → On** →
   khởi động lại máy. (Mục này chỉ hiện sau khi đã cài app lần đầu.)
7. Mở app **Nhót Phim**.

### Giới hạn của Apple ID miễn phí

- App **hết hạn sau 7 ngày** → phải ký lại (không cần build lại nếu còn file IPA).
- Tối đa **3 app sideload** trên máy, **10 App ID / 7 ngày**.
- Ký lại: mở Sideloadly → kéo lại đúng file IPA → Start. **Không xoá app trước
  khi ký lại** để giữ dữ liệu (đăng nhập, lịch sử xem).
- Muốn tự ký lại qua Wi-Fi: dùng **AltStore + AltServer** (<https://altstore.io>)
  trên PC cùng mạng.

### Lỗi thường gặp

| Lỗi | Cách xử lý |
|---|---|
| `App ID cannot be registered` | Đổi Bundle ID trong Sideloadly (Advanced Options), hoặc sửa `appId` trong `capacitor.config.ts` rồi build lại |
| App mở lên rồi thoát ngay | Chưa bật **Developer Mode** (iOS 16+), hoặc chứng chỉ đã bị thu hồi → ký lại |
| `Untrusted Developer` | Trust trong Settings → VPN & Device Management |
| Không thấy mục Developer Mode | Cài app một lần, sau đó mở Settings → Privacy & Security |
| Sideloadly lỗi Anisette | Cập nhật Sideloadly, dùng Anisette server mặc định trong Settings của nó |

---

## 3. Cập nhật về sau

| Việc bạn làm | Cần build lại IPA? |
|---|---|
| Thêm phim, tập mới, sửa metadata | ❌ Không — sync dữ liệu lên Supabase/GitHub Pages là xong |
| Sửa lỗi giao diện, player, tìm kiếm | ❌ Không — deploy web là app tự cập nhật |
| Đổi icon, tên app, bundle id | ✅ Có — Run workflow rồi cài đè |
| Hết hạn 7 ngày (Apple ID free) | ⚠️ Chỉ cần **ký lại** file IPA cũ, không build lại |

---

## 4. Đổi URL / tên / bundle id

- **URL**: đổi input `site_url` khi chạy workflow (hoặc mặc định trong
  `capacitor.config.ts`, `.github/workflows/ios-ipa.yml`, và nút "Thử lại" trong
  `www/index.html`).
- **Tên app**: input `app_name` hoặc `appName` trong `capacitor.config.ts`.
- **Bundle id**: `appId` trong `capacitor.config.ts`
  (mặc định `com.nhotphim.app`). Đổi bundle id = app mới, dữ liệu cũ không
  chuyển sang.

---

## 5. Cấu trúc

```
app-ios/
├─ capacitor.config.ts        # appId, tên, URL site, màu nền
├─ www/index.html             # trang offline (khi mất mạng)
├─ resources/
│  ├─ icon-1024.png           # icon app
│  └─ splash-2732x2732.png    # splash screen
├─ scripts/patch-ios.mjs      # icon/splash, Info.plist, version, audio session
└─ ios/                       # project Xcode (Capacitor sinh ra)
```

Workflow nằm ở `.github/workflows/ios-ipa.yml`.

---

## 6. Ghi chú kỹ thuật

- `server.url` khiến app load site remote; `server.errorPath` hiện trang offline
  khi mất mạng.
- `NSAllowsArbitraryLoadsInWebContent` cho phép media `http://` phát trong
  WebView (nhiều nguồn phim dùng http).
- `AVAudioSession` category `.playback` để phim vẫn có tiếng khi bật công tắc
  im lặng.
- Link `target="_blank"` (Telegram, trailer…) mở bằng Safari; link nội bộ ở lại
  trong app (hành vi mặc định của Capacitor).
- Nếu sau này có Mac: chạy `npm ci && npx cap sync ios` (tạo workspace + Pods),
  sau đó mở `ios/App/App.xcworkspace` bằng Xcode, chọn team rồi Run.
  Có tài khoản 99$/năm thì dùng TestFlight (build hết hạn sau 90 ngày) thay cho
  ký lại 7 ngày.
