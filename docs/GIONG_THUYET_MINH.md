# Giọng thuyết minh của kênh Xây Thế Nào 3D

Áp dụng cho cả kênh, XTN01–XTN110.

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

### XTN56–XTN110: không nhắc tên người dẫn nào

55 tập mới không xưng tên trong lời đọc, kể cả Nguyễn Tú. Lời đọc chỉ xưng "chúng ta" hoặc "ta". Phần dưới chỉ áp dụng cho XTN01–XTN55.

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

Giọng khai báo trong `tools/voice.py`, không viết vào `script.md`.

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

Cả 110 tập đã có giọng trong `voice/`. Tên nước ngoài và đơn vị đọc theo `assets/voice_lexicon.json`; muốn đổi cách đọc một tên thì sửa ở đó, phụ đề vẫn giữ chữ gốc.

Câu "Mình là Nguyễn Tú." đã có trong cảnh mở đầu của 55 kịch bản XTN01–XTN55. Kịch bản XTN56–XTN110 không có câu xưng tên. Đọc giọng: `python3 tools/voice.py <Mã>`; `tools/make_film.py` tự lồng giọng vào phim.

Nhịp đọc chung cả kênh (`PACE` trong `tools/voice.py`): chậm còn 93%, nghỉ thêm giữa câu và giữa cảnh; tập ngắn nghỉ nhiều hơn để phim đủ 10 phút. Không sửa riêng từng tập.
