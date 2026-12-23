# Giọng thuyết minh của kênh Xây Thế Nào 3D

Áp dụng cho cả 55 tập.

## Đã chốt

| Mục | Giá trị |
|---|---|
| Giọng | **Hải Đăng** (nam, miền Bắc, phong cách tự nhiên) |
| Tên người dẫn trong phim | **Nguyễn Tú** (được dùng, không bắt buộc) |
| Công cụ | VieNeu-TTS v3 Turbo, chạy trên CPU, miễn phí |
| Số giọng mỗi tập | Một giọng từ đầu đến cuối, không đổi giữa các tập |

## Quy tắc chính: giọng là Hải Đăng, nhưng phim không nhắc tên Hải Đăng

"Hải Đăng" chỉ là tên cài đặt của giọng đọc. Người xem nghe giọng này, nhưng không nghe và không thấy tên đó.

Tên giọng và tên công cụ TTS **không được có** trong:

- lời đọc: không có câu "Xin chào, mình là Hải Đăng", "Hải Đăng xin chào các bạn", "giọng đọc Hải Đăng";
- phụ đề `.srt` và chữ lời dẫn trên hình;
- tiêu đề, nhãn, thẻ số liệu, phần kết trong phim;
- thumbnail, tiêu đề, mô tả và thẻ của video.

### Cần xưng tên thì dùng Nguyễn Tú

Tên người dẫn duy nhất được dùng là **Nguyễn Tú**, chủ kênh. Giọng đọc vẫn là Hải Đăng.

- Xưng tên nhiều nhất hai lần mỗi tập: một lần sau câu hỏi mở đầu, một lần ở lời chào cuối.
- Không đặt câu xưng tên lên trước câu hỏi mở đầu.
- Không xưng tên cũng được. Phần còn lại của tập xưng "chúng ta" hoặc "ta".

| Không viết | Viết |
|---|---|
| Mình là Hải Đăng. Hôm nay, chúng ta dựng lại Đại Kim Tự Tháp Giza. | Mình là Nguyễn Tú. Hôm nay, chúng ta dựng lại Đại Kim Tự Tháp Giza. |
| Hải Đăng cảm ơn các bạn đã xem. | Nguyễn Tú cảm ơn các bạn đã xem. |

### Ngoại lệ: tập XTN11

XTN11 nói về **ngọn hải đăng Alexandria**. Ở đây "hải đăng" là tên công trình, nên vẫn đọc và hiện chữ bình thường. Khi rà lỗi, đừng xoá nhầm.

## Chỗ khai báo giọng

Khai báo giọng ở lệnh chạy, không viết vào `script.md`:

```
--voice "Hải Đăng"
```

Trong `script.md` không dùng `[voice=Hải Đăng]` hay `@Hải Đăng:`. Hai cách này không bị đọc thành tiếng, nhưng để tên giọng nằm ngoài kịch bản thì không thể lọt vào phụ đề.

## Trước khi đọc

- Bỏ mã nguồn `[Sx]` và dòng ghi chú `//`: chỉ đọc lời dẫn.
- Nghe lại số, đơn vị và tên riêng nước ngoài (ví dụ "146,6 m", "Khufu", "m³").

## Ghi nhãn AI khi đăng

Mô tả video ghi: "Giọng đọc và lời dẫn có sử dụng AI." Không cần nêu tên giọng.

## Kiểm tra trước khi xuất phim

- [ ] Cả tập dùng giọng Hải Đăng.
- [ ] Tìm "Hải Đăng" trong `script.md`, `.srt` và phần SEO: không có kết quả (riêng XTN11 chỉ được là ngọn hải đăng).
- [ ] Nếu có xưng tên thì chỉ là Nguyễn Tú, nhiều nhất hai lần.
- [ ] Mô tả video có nhãn AI.

## Tình trạng

Mới chốt quy tắc, **chưa lồng giọng vào tập nào**. `tools/make_film.py` hiện vẫn xuất phim chỉ có chữ và nhạc nền; phần đọc giọng sẽ thêm vào khi bắt đầu làm.
