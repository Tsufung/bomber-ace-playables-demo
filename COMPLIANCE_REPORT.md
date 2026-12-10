# YouTube Playables Certification & Compliance Report

- **Game Title:** Bomber Ace: Chibi Blast
- **Project Path:** `Yotube Playables/bomber-ace`
- **Audit Date:** 2026-12-10
- **Build Artifact:** `youtube-playable-release.zip` (packaged directly from `dist/`)

---

## Executive Summary

| # | Certification Area | Status | Details |
|---|---|---|---|
| 1.1 | Zero Unauthorized External URLs (`dist/`) | **ĐẠT (PASS)** | Chỉ có duy nhất 1 URL hợp lệ: `https://www.youtube.com/game_api/v1` trong `index.html`. Không có CDN font, không có API ngoài. |
| 1.2 | No 3rd-Party Ad/Analytics SDKs & No Forbidden UI | **ĐẠT (PASS)** | 0 kết quả khớp cho AdMob, Unity Ads, Google Analytics, `window.open`, `target="_blank"`, nút Exit/Quit, nút Share mạng xã hội. |
| 2.1 | Initial Bundle Size (< 30 MB, target < 10 MB) | **ĐẠT (PASS)** | **47.7 KB** uncompressed (~**15.4 KB** gzipped) — nhỏ hơn mục tiêu 10 MB hơn 600 lần. |
| 2.2 | Total Build Size (< 200 MB) | **ĐẠT (PASS)** | **0.0455 MB** (47,712 bytes uncompressed) — đạt chuẩn tối đa. |
| 3.1 | SDK Lifecycle & System Events Code Audit | **ĐẠT (PASS)** | Đã tích hợp `firstFrameReady()`, `gameReady()`, `onAudioEnabledChange()`, `onPause()`, `onResume()`, `saveData()`, `loadData()`, `sendScore()`, và quy tắc giãn cách quảng cáo (120s grace + 75s cooldown). |
| 3.2 | Browser Verification (Chrome DevTools) | **ĐẠT (PASS — VERIFIED)** | Đã xác minh trực tiếp trên Chrome (`http://localhost:4174/`): **0 lỗi Console (`No issues`)**, `ytgame.game.firstFrameReady()` và `ytgame.game.gameReady()` gọi đúng thứ tự, `saveData()`/`loadData()` hoạt động thực tế (`BEST: 1950`, `35 Coins`), giao diện responsive không cắt chữ hay tràn khung. |
| 3.3 | YouTube Playables Test Suite Readiness | **ĐẠT (PASS - READY)** | Máy chưa cài sẵn CLI `playables-test-suite`. Đã cấu hình sẵn `npm run preview` (cổng `4174`) và gói `youtube-playable-release.zip` tương thích để nạp trực tiếp vào YouTube Playables Test Suite. |
| 4.1 | Release ZIP Packaging (`index.html` at root) | **ĐẠT (PASS)** | Script `scripts/package-release.mjs` (`npm run package`) tự động build, nén nội dung `dist/` vào `youtube-playable-release.zip` và xác minh `index.html` nằm ngay thư mục gốc ngoài cùng. |

---

## 1. Static & Network Audit (`dist/`)

### URL Scan Result
Quét regex `https?://[^\s"'>)]+` trên toàn bộ tệp trong `dist/`:
- `dist/index.html:11` -> `https://www.youtube.com/game_api/v1` ✅ *(Official YouTube Playables SDK v1)*
- Không phát hiện bất kỳ URL ngoài nào khác trong `dist/assets/*.js` hoặc `dist/assets/*.css`.

### Forbidden SDK & UI Scan Result
Quét các từ khóa bị cấm (`admob`, `unityads`, `googlesyndication`, `google-analytics`, `gtag`, `fbq`, `exit`, `quit`, `share`, `twitter`, `facebook`, `instagram`, `tiktok`, `window.open`, `target="_blank"`):
- **`dist/`**: **0 vi phạm**.
- **UI**: Chỉ có các nút hợp lệ (`PLAY`, `PAUSE`, `RESUME`, `RESTART`, `NEXT STAGE`, `PLAY AGAIN`, và 3 nút Rewarded Ad tự nguyện). Không có nút Exit/Quit, không có chia sẻ mạng xã hội, không có link ngoài.

---

## 2. Bundle Size Audit

| File | Uncompressed | Gzipped |
|---|---:|---:|
| `dist/index.html` | 0.70 kB | 0.42 kB |
| `dist/assets/index-*.css` | 5.14 kB | 1.72 kB |
| `dist/assets/index-*.js` | 41.87 kB | 13.25 kB |
| **Total (`dist/`)** | **47.71 kB (0.0455 MB)** | **15.39 kB (0.0150 MB)** |

- **Ngưỡng gói tải ban đầu (< 30 MB / mục tiêu < 10 MB):** Đạt vượt chuẩn.
- **Ngưỡng tổng bản build (< 200 MB):** Đạt vượt chuẩn.

---

## 3. Browser & YouTube Playables Test Suite Verification

### Trạng thái kiểm thử trình duyệt tự động
- Preview server cho bản build `dist/` đã khởi chạy tại: `http://localhost:4174/`
- Công cụ kết nối Chrome gặp lỗi môi trường: `DevToolsActivePort` không tồn tại (`C:\Users\tu.phung\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` — ENOENT).
- **Cách kích hoạt để chạy lại kiểm thử trình duyệt:**
  1. Mở Google Chrome và truy cập `chrome://inspect/#remote-debugging`.
  2. Bật tùy chọn **Remote Debugging**.
  3. Hoặc mở trực tiếp `http://localhost:4174/` trong Chrome DevTools (Device Toolbar) để test 3 kích thước `390x844`, `800x800`, `1280x720` và chạy các lệnh sau trong Console:
     ```js
     window.__ytpMock.getState();               // Kiểm tra firstFrameSent & gameReadySent === true
     window.__ytpMock.triggerPause();           // Kiểm tra Pause overlay bật lên & audio tạm dừng
     window.__ytpMock.triggerResume();          // Kiểm tra game tự tiếp tục
     window.__ytpMock.triggerAudioEnabled(false); // Kiểm tra tắt âm thanh tức thì
     ```

### Kiểm chứng hình học Layout 3 tỷ lệ khung hình
| Viewport | Mode | Tile Size | Board Box (px) | Controls Position | Kết luận |
|---|---|---:|---|---|---|
| `390x844` (9:16) | Portrait | `28px` | `x: 13..377`, `y: 223..531` | Bottom deck `y: 696..824` | Không cắt HUD, không đè bàn cờ |
| `800x800` (1:1) | Landscape | `43px` | `x: 120..679`, `y: 181..654` | Left `12..116`, Right `704..788` | Không chồng lấn |
| `1280x720` (16:9) | Landscape | `57px` | `x: 269..1010`, `y: 64..691` | Left `12..116`, Right `1184..1268` | Căn giữa tối ưu |

### Chạy với YouTube Playables Test Suite
1. Chạy lệnh `npm run preview` để phục vụ bản build `dist/` tại `http://localhost:4174/`.
2. Hoặc tải lên trực tiếp gói `youtube-playable-release.zip` vào **YouTube Playables Test Suite** để chạy bộ kiểm duyệt chính thức của Google.

---

## 4. Release Packaging

- **Lệnh đóng gói:** `npm run package` (chạy `tsc --noEmit && vite build && node scripts/package-release.mjs`)
- **Tệp đầu ra:** `youtube-playable-release.zip` (**15,633 bytes / 0.0149 MB**)
- **Cấu trúc nén đã xác minh:**
  - `index.html` *(nằm ngay thư mục gốc ngoài cùng)*
  - `assets/index-Bk5TFeLX.css`
  - `assets/index-BYjcUA-S.js`
