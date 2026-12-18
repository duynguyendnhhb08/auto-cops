# Stickman Crime Studio (Auto-Cops)

Ứng dụng tạo video hoạt hình **2D Stickman** từ kịch bản văn bản bất kỳ (Tiếng Việt, Anh, Nhật, Hàn, Đức), hỗ trợ tỷ lệ **16:9 (YouTube HD)** & **9:16 (TikTok / Shorts / Reels)**, xuất thẳng file **`.mp4` (H.264/AAC)** kèm giọng đọc **ai33.pro**, hiệu ứng **SFX**, vẽ hình bằng **Muse AI / Gemini API / AI33 Imagen 3**, và **tự động cập nhật từ GitHub Releases**.

## Tải bản cài đặt Windows (.exe)
Vào mục **[Releases](https://github.com/duynguyendnhhb08/auto-cops/releases)** để tải:
- **`Stickman Crime Studio Setup x.x.x.exe`** — Bản cài đặt chuẩn, tự động kiểm tra & cập nhật khi có phiên bản mới.
- **`Stickman Crime Studio x.x.x.exe`** — Bản Portable chạy ngay không cần cài đặt.

## Tính năng nổi bật
- **Nhập kịch bản bất kỳ (không giới hạn số cảnh)** — hỗ trợ 5 ngôn ngữ (`VI`, `EN`, `日本語`, `한국어`, `Deutsch`), tự tách cảnh không cắt chữ.
- **Động cơ 2D Stickman lắp ghép (0 token)** — 18 bối cảnh (ngoại ô, phòng xử án, đồn cảnh sát, bệnh viện, cửa hàng, rừng rậm, làng miền núi, văn phòng, họp báo, trường quay...), 60+ vai trò/nghề nghiệp, 11 loại phương tiện, thú dữ/chó K9/chó nhà, drone quét nhiệt.
- **Vẽ hình AI siêu tiết kiệm** — hỗ trợ **Muse AI**, **Gemini API** (`gemini-2.5-flash-image` / `Imagen 4`), **AI33.pro** (`Imagen 3`), tự gom bối cảnh trùng để tiết kiệm token.
- **Giọng đọc studio AI33.pro** — hỗ trợ Vbee (tiếng Việt), ElevenLabs Multilingual v2 (đa ngôn ngữ), MiniMax, tự căn thời lượng cảnh và trộn trực tiếp vào file video.
- **Xuất Video `.mp4` (H.264 + AAC)** ở cả hai tỷ lệ `16:9` (1280×720) và `9:16` (720×1280).
- **Auto-Update tích hợp sẵn** — kiểm tra & cập nhật bản mới ngay trong ứng dụng từ GitHub Releases.

## Chạy từ mã nguồn (Development)
```bash
npm install
npm run dev          # Chạy bản Web tại http://localhost:5173
npm run dist         # Đóng gói bản Windows .exe vào thư mục release/
```

## Phát hành phiên bản mới (Tự động cập nhật cho mọi máy)
1. Tăng `"version"` trong `package.json` (ví dụ `1.0.1`).
2. Commit và đẩy tag:
```bash
git add .
git commit -m "Release v1.0.1"
git tag v1.0.1
git push origin main --tags
```
GitHub Actions sẽ tự động build file `.exe` mới + `latest.yml` và đăng lên Releases; mọi máy đang cài app sẽ tự nhận thông báo cập nhật!
