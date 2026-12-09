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
| `site_url` | `https://vinh1712.github.io/nhotphim/` | URL app mở (có thể là `http://192.168.x.x:3000/`) |
| `version` | `1.0.0` | Version hiển thị |
| `build` | số lần chạy | Build number |
| `app_name` | `Nhót Phim` | Tên dưới icon |
| `bundle_id` | `com.nhotphim.app` | Bundle ID — dùng `.dev` để cài song song |
| `dev_mode` | `false` | Xoá cache web mỗi lần mở app |

Có thể up thẳng lên release để tải bằng điện thoại (mở link này bằng Safari
trên iPhone là tải được):

```bash
gh release upload tmp-ipa NhotPhim-unsigned.ipa#NhotPhim-1.0.6.ipa \
  -R vinh1712/nhotphim-web --clobber
```

Bản đã build & upload sẵn:

<https://github.com/vinh1712/nhotphim-web/releases/download/tmp-ipa/NhotPhim-1.0.6.ipa>

---

## 2. Cài bằng TrollStore (iOS 15.5)

Link tải trực tiếp (mở bằng Safari trên iPhone):

<https://github.com/vinh1712/nhotphim-web/releases/download/tmp-ipa/NhotPhim-1.0.6.ipa>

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

## 2b. Test code web trên iPhone (dev, không cần push)

1. Trên PC: chạy `npm run dev` trong repo web, mở firewall cho cổng 3000.
2. Lấy IP LAN: `ipconfig` → dòng `IPv4 Address` (ví dụ `192.168.1.20`).
3. Run workflow với:
   - `site_url` = `http://192.168.1.20:3000/`
   - `bundle_id` = `com.nhotphim.app.dev`
   - `dev_mode` = ✅
4. Cài IPA vừa build bằng TrollStore — nó nằm **song song** với app thật.
5. Lần đầu mở, iPhone hỏi **Local Network** → Allow.

Lưu ý:

- Cùng Wi-Fi, PC không sleep.
- `dev_mode` xoá cache web mỗi lần mở → luôn thấy code mới (không xoá
  cookie/đăng nhập).
- App dev dùng bundle id khác nên **không ghi đè** app thật, dữ liệu tách riêng.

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
  `capacitor.config.ts` và `.github/workflows/ios-ipa.yml`.
- **Tên app**: input `app_name` hoặc `appName` trong `capacitor.config.ts`.
- **Bundle id**: input `bundle_id` khi chạy workflow (patch vào
  `project.pbxproj`). Mặc định `com.nhotphim.app`; dùng `com.nhotphim.app.dev`
  cho bản test cài song song. Đổi bundle id = app mới, dữ liệu cũ không chuyển
  sang.

---

## 4b. Đổi icon app (tự làm)

Icon nằm ở **một file duy nhất**:

```
app-ios/resources/icon-1024.png
```

Cách đổi:

1. Chuẩn bị ảnh **PNG vuông 1024×1024**, không nền trong suốt (iOS tự bo góc;
   góc trong suốt sẽ bị đen).
2. Ghi đè file trên (giữ đúng tên `icon-1024.png`).
3. Commit + push → **Actions → Run workflow** → cài IPA mới bằng TrollStore.
4. Cài **đè** lên app cũ (giữ nguyên bundle id) → vẫn giữ dữ liệu/đăng nhập.

Lưu ý:

- **Đừng sửa** file trong
  `app-ios/ios/App/App/Assets.xcassets/AppIcon.appiconset/` — mỗi lần build
  `scripts/patch-ios.mjs` sẽ chép đè từ `resources/icon-1024.png`.
- Đổi icon **bắt buộc build lại IPA** (icon là phần native), khác với nội dung
  phim/giao diện web.
- iOS hay cache icon cũ: nếu vẫn thấy icon cũ thì xoá app rồi cài lại.
- Muốn đổi ảnh hiện lúc mở app (launch screen): thay
  `app-ios/resources/splash-2732x2732.png` (ảnh vuông, nền tối, logo ở giữa).
  Màn load sau đó là của web (`LoadingOverlay`), đổi trong code web.

---

## 5. Lỗi thường gặp

| Hiện tượng | Nguyên nhân / cách xử lý |
|---|---|
| Cài được nhưng mở là văng | `MinimumOSVersion` trong `Info.plist` lớn hơn iOS máy; hoặc binary không phải `arm64`; hoặc app dùng API chỉ có trên iOS mới hơn. Kiểm tra mục 7 |
| Trang trắng / "Không kết nối được" | Mất mạng, hoặc `site_url` sai/không có dấu `/` cuối. Mở Safari kiểm tra URL |
| TrollStore báo lỗi khi cài | Cập nhật TrollStore bản mới; kiểm tra dung lượng trống; thử cài lại |
| App dev (LAN) không tải được | Cùng Wi-Fi, PC không sleep, firewall mở cổng dev; lần đầu phải bấm **Allow** ở hộp thoại Local Network (Settings → Privacy → Local Network) |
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
├─ scripts/patch-ios.mjs      # icon/splash, plist, bundle id, version, native bridge
└─ ios/                       # project Xcode (Capacitor sinh ra, target iOS 14)
```

Workflow: `.github/workflows/ios-ipa.yml`.

---

## 7. Kỹ thuật

- `server.url` khiến app load site remote; `server.errorPath` hiện trang offline
  khi mất mạng. Trang offline tự thử lại (3s → 30s) và có nút mở bằng Safari.
- `ios.contentInset: "never"` + `NHBridgeViewController` tự đệm safe-area:
  WebKit không trả `env(safe-area-inset-*)` khi tắt contentInset, nên native
  đọc `window.safeAreaInsets` rồi set `padding` cho `body` và `header.fixed`
  (kèm `overflow-x: hidden`). Nhờ vậy header không bị tai thỏ che, xoay ngang
  vẫn chừa hai bên, mà không hở khoảng trống khi kéo trang.
- `NHNavigationDelegateProxy` đệm lại safe-area sau **mỗi lần tải trang** (site
  dùng nhiều `<a>` tải lại cả trang).
- `NHBridgeViewController` (chèn trong `AppDelegate.swift`):
  - không chèn màn load native — app hiện thẳng màn load của web (tránh 2 màn
    load chồng nhau); nền WebView tối `#0f111a` nên không nháy trắng
  - PiP: đang **full màn + phát** mà vuốt về Home thì iOS thu phim vào cửa sổ
    nổi và **vẫn phát**. App ghi lại **cửa sổ fullscreen native** (lúc nó
    hiện/biến mất) và cờ `__nhFS` trong trang, nên không pause nhầm lúc iOS vừa
    thoát fullscreen để chuyển sang PiP.
  - rời PiP bằng nút "về app": nếu iOS pause video thì tự phát lại (chỉ khi vừa
    rời PiP trong ~2 giây). Đóng PiP trên màn hình chính rồi mở app sau thì
    **không** tự phát.
  - đang **tắt** hoặc **xem thường** thì rời app là dừng hẳn (kể cả khi iOS kịp
    tự bật PiP cho video xem thường).
  - không đụng `AVAudioSession` khi quay lại app (set lại category/session lúc
    đó có thể làm dừng phim đang PiP); WebKit tự bật session khi phát.
  - tắt data detector (số điện thoại không thành link), pinch zoom, kéo ngang
    cả trang, vuốt back/forward
  - link `target="_blank"` (`http/https`) mở `SFSafariViewController` **trong
    app**; scheme khác (`tg://`, `mailto:`…) vẫn để Capacitor mở app tương ứng.
- Khi app **vào background** (`applicationDidEnterBackground`, không phải
  `willResignActive` — mở Control Center/cuộc gọi đến không làm dừng phim):
  nếu không full màn/PiP thì pause toàn bộ media (`pauseAllMediaPlayback` + JS).
  Không tắt `AVAudioSession` để tránh ảnh hưởng phiên PiP.
- IPA build với `CODE_SIGNING_ALLOWED=NO` (unsigned, arm64) — TrollStore ký khi
  cài.
- `Info.plist` có `UIBackgroundModes = audio` (Background Modes → Audio, AirPlay,
  Picture in Picture). Bắt buộc để iOS không treo app khi vuốt về Home, nhờ đó
  PiP phát tiếp và nút phát/dừng trong PiP phản hồi ngay.
- Kiểm tra IPA sau khi build:

  ```bash
  unzip -l NhotPhim-unsigned.ipa | head
  unzip -p NhotPhim-unsigned.ipa 'Payload/App.app/Info.plist' | plutil -p -
  ```

  `MinimumOSVersion` phải là `14.0` (hoặc ≤ iOS máy) và binary phải có kiến trúc
  `arm64`.

- Nếu sau này có Mac: `npm ci && npx cap sync ios`, mở
  `ios/App/App.xcworkspace` bằng Xcode, chọn team rồi Run.
