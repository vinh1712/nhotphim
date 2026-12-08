# Nhót Phim — app iOS (TrollStore, iOS 15.5+)

Đây là **vỏ native mỏng** (Capacitor 7 + WKWebView) mở thẳng site
`https://vinh1712.github.io/nhotphim/`. Phim, dữ liệu và giao diện vẫn nằm trên
web, nên:

- **Thêm phim / sửa lỗi web → KHÔNG cần build lại IPA.** Deploy web xong mở app
  là có ngay.
- **Chỉ build lại IPA khi** đổi icon, tên app, bundle id, hoặc thêm tính năng
  native.

IPA build **unsigned** trên GitHub Actions; TrollStore tự ký khi cài nên **không
cần Apple ID, không hết hạn 7 ngày**.

---

## 1. Build IPA

1. Push code lên GitHub (repo `vinh1712/nhotphim`).
2. Vào **Actions → Build iOS IPA (unsigned) → Run workflow**.
3. Chờ ~5–10 phút, tải artifact **NhotPhim-ipa**.
4. Giải nén được `NhotPhim-unsigned.ipa`.

Tham số:

| Input | Mặc định | Ý nghĩa |
|---|---|---|
| `site_url` | `https://vinh1712.github.io/nhotphim/` | URL app mở |
| `version` | `1.0.0` | Version hiển thị |
| `build` | số lần chạy | Build number |
| `app_name` | `Nhót Phim` | Tên dưới icon |

Có thể up thẳng lên release để tải bằng điện thoại (mở link này bằng Safari
trên iPhone là tải được):

```bash
gh release upload tmp-ipa NhotPhim-unsigned.ipa#NhotPhim-1.0.0.ipa \
  -R vinh1712/nhotphim-web --clobber
```

Bản đã build & upload sẵn:

<https://github.com/vinh1712/nhotphim-web/releases/download/tmp-ipa/NhotPhim-1.0.0.ipa>

---

## 2. Cài bằng TrollStore (iOS 15.5)

Link tải trực tiếp (mở bằng Safari trên iPhone):

<https://github.com/vinh1712/nhotphim-web/releases/download/tmp-ipa/NhotPhim-1.0.0.ipa>

1. Tải file `.ipa` về máy (Safari/Files).
2. Mở **TrollStore** → biểu tượng **+** (hoặc bấm vào file IPA trong Files →
   Share → TrollStore).
3. Chọn **Install**.
4. Ra màn hình chính mở **Nhót Phim**.

Ghi chú:

- IPA **không cần ký** — TrollStore ký bằng `ldid` khi cài, app **không hết hạn**.
- App đặt deployment target **14.0** nên chạy tốt trên **iOS 15.5** (và 16–18).
- Nếu cài xong mà app văng ngay, xem mục **5**.

### Nếu không có TrollStore

Vẫn có thể sideload bằng Sideloadly + Apple ID free (xem bản README trước trong
lịch sử git). Khi đó app hết hạn sau 7 ngày và phải ký lại.

---

## 3. Cập nhật về sau

| Việc bạn làm | Cần build lại IPA? |
|---|---|
| Thêm phim, tập mới, sửa metadata | ❌ Không — deploy dữ liệu là xong |
| Sửa lỗi giao diện, player, tìm kiếm | ❌ Không — deploy web là app tự cập nhật |
| Đổi icon, tên app, bundle id | ✅ Có — Run workflow rồi cài đè trong TrollStore |

---

## 4. Đổi URL / tên / bundle id

- **URL**: input `site_url` khi chạy workflow, hoặc sửa mặc định trong
  `capacitor.config.ts`, `.github/workflows/ios-ipa.yml`, và nút "Thử lại" của
  `www/index.html`.
- **Tên app**: input `app_name` hoặc `appName` trong `capacitor.config.ts`.
- **Bundle id**: `appId` trong `capacitor.config.ts` (mặc định
  `com.nhotphim.app`). Đổi = app mới, dữ liệu cũ không chuyển sang.

---

## 5. Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
|---|---|
| Cài được nhưng mở là văng | `MinimumOSVersion` trong `Info.plist` lớn hơn iOS máy; hoặc binary không phải `arm64`; hoặc app dùng API chỉ có trên iOS mới hơn. Kiểm tra mục 7 |
| Trang trắng / "Không kết nối được" | Mất mạng, hoặc `site_url` sai/không có dấu `/` cuối. Mở Safari kiểm tra URL |
| TrollStore báo lỗi khi cài | Cập nhật TrollStore bản mới; kiểm tra dung lượng trống; thử cài lại |
| Đổi icon/tên nhưng không thấy | Xoá app cũ rồi cài lại (bundle id đổi = app mới) |

---

## 6. Cấu trúc

```
app-ios/
├─ capacitor.config.ts        # appId, tên, URL site, màu nền
├─ www/index.html             # trang offline (khi mất mạng)
├─ resources/
│  ├─ icon-1024.png           # icon app
│  └─ splash-2732x2732.png    # splash screen
├─ scripts/patch-ios.mjs      # icon/splash, Info.plist, version, audio session
└─ ios/                       # project Xcode (Capacitor sinh ra, target iOS 14)
```

Workflow: `.github/workflows/ios-ipa.yml`.

---

## 7. Kỹ thuật

- `server.url` khiến app load site remote; `server.errorPath` hiện trang offline
  khi mất mạng.
- `NSAllowsArbitraryLoadsInWebContent` cho phép media `http://` phát trong
  WebView.
- `AVAudioSession` category `.playback` để phim vẫn có tiếng khi bật công tắc
  im lặng.
- IPA build với `CODE_SIGNING_ALLOWED=NO` (unsigned, arm64) — TrollStore ký khi
  cài.
- Kiểm tra IPA sau khi build:

  ```bash
  unzip -l NhotPhim-unsigned.ipa | head
  unzip -p NhotPhim-unsigned.ipa 'Payload/App.app/Info.plist' | plutil -p -
  ```

  `MinimumOSVersion` phải là `14.0` (hoặc ≤ iOS máy) và binary phải có kiến trúc
  `arm64`.

- Nếu sau này có Mac: `npm ci && npx cap sync ios`, mở
  `ios/App/App.xcworkspace` bằng Xcode, chọn team rồi Run.
