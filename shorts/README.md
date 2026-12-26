# 110 Shorts của kênh Xây Thế Nào 3D

Mỗi phim dài có một Short dọc 1080x1920, dài 30–50 giây. Mỗi thư mục `XTNxx/` có:

| File | Nội dung |
|---|---|
| `XTNxx_short.json` | Tiêu đề, mô tả, thẻ, hashtag và metadata SEO; phần `youtube` đúng khuôn YouTube Data API |
| `XTNxx_short.srt` | Phụ đề khớp lời đọc |
| `XTNxx_short_cover.jpg` | Ảnh bìa dọc |
| `short.json` | Bản gốc để sửa: lời đọc, cảnh 3D của từng câu, chữ trên hình, SEO |
| `voice.opus`, `timeline.json` | Giọng đọc và mốc giờ từng câu |

File MP4 không nằm trong repo; chúng ở Google Drive, thư mục "55 Shorts (kèm SEO)" cho XTN01–XTN55 và "55 Trailer Shorts 01-55 (XTN56-XTN110, kèm SEO)" cho XTN56–XTN110.

## Đăng lên YouTube
1. Tải MP4 lên, dán tiêu đề và mô tả trong JSON, thêm file SRT.
2. Phần "Video liên quan" của Short: chọn phim dài ghi ở `relatedVideo`.
3. Bật khai báo nội dung tạo bằng AI (giọng đọc là giọng AI).

## Sửa một Short
```
python3 tools/shorts.py voice XTN16    # sau khi sửa lời trong short.json
python3 tools/shorts.py sheet XTN16    # xem nhanh hình
python3 tools/shorts.py covers XTN16
python3 tools/shorts.py pack           # đóng gói lại SEO và phụ đề
```
Render: ghi mã tập vào `shorts-queue.txt` rồi đẩy lên `main`; lấy MP4 ở mục Actions, gói `short-XTNxx`.
