# Gói đăng YouTube cho 110 tập

Mỗi tập một thư mục `XTNxx/`, `index.json` là danh sách cả 110 tập theo thứ tự.

| File | Dùng để |
|---|---|
| `XTNxx.srt` | Phụ đề tiếng Việt, mốc giờ lấy từ chính giọng đọc của phim |
| `XTNxx_thumbnail.jpg` | Ảnh bìa 1280×720 |
| `XTNxx.json` | Tiêu đề, mô tả (có mốc chương và nguồn), thẻ tag, hashtag, metadata |
| `chapters.json` | Dữ liệu gốc: chương ứng với cảnh nào, chữ và cảnh của ảnh bìa |

## Các trường trong `XTNxx.json`

- `youtube.snippet` và `youtube.status`: đúng khuôn `videos.insert` của YouTube Data API v3, gửi thẳng được.
  - `privacyStatus` là `private`: tải lên xong vẫn ở chế độ riêng tư cho tới khi bạn mở công khai.
  - `containsSyntheticMedia` là `true` vì giọng đọc tạo bằng AI.
- `originalTitle`: tiêu đề trong Excel, trùng tên file phim đã giao (`NN. Tiêu đề.mp4`).
- `altTitles`: hai tiêu đề khác để thử A/B. `keywords`: từ khóa chính. `hashtags`: ba thẻ, đã có ở cuối mô tả.
- `chapters`: mốc chương, đã nằm sẵn trong mô tả.

## Đăng bằng tay

1. Tải phim lên, chép `youtube.snippet.title`, `description` và `tags` vào YouTube Studio.
2. Chọn ảnh bìa `XTNxx_thumbnail.jpg`.
3. Mục Phụ đề: chọn Tiếng Việt, tải `XTNxx.srt` lên, loại "Có thời gian".

## Làm lại

```bash
python3 tools/seo_pack.py ask XTN16      # hỏi Claude API về chương và chữ ảnh bìa (khoảng 0,02 USD một tập, ghi đè chapters.json)
python3 tools/seo_pack.py build          # ghép .srt và .json, miễn phí
python3 tools/seo_pack.py thumbs XTN16   # vẽ ảnh bìa, miễn phí
python3 tools/seo_pack.py check          # kiểm tra XTN01–55; tập mới thì ghi mã: XTN56 XTN57 …
```
