# Nâng cấp hình trước khi render (đợt 2)

Bản render đầu cho thấy khoảng hai phần ba số cảnh gần trùng hình với cảnh trước đó: mỗi tập xoay quanh 5–6 góc máy. Người xem 12 phút sẽ chán. Đợt này sửa đúng chuyện đó.

## Mục tiêu mỗi tập

`python3 tools/shot_audit.py <Mã>`:
- 0 cảnh TRỐNG, 0 cảnh PHẲNG, 0 LỖI;
- LẶP không quá 10% số cảnh, và không lặp hai cảnh liền nhau.

Rồi xem bằng mắt: `python3 tools/shot_audit.py <Mã> --sheet previews/v2` và mở `previews/v2/<Mã>.jpg`. Hình phải đúng ý câu lời dẫn: nói móng thì thấy móng, nói tàu thì thấy tàu. Đạt số mà hình sai ý là chưa xong.

Sửa một đoạn thì xem riêng đoạn đó cho nhanh (vài giây): `python3 tools/shot_audit.py <Mã> --still hook~2 --at 0.5 --out a.png`.

## Cách làm

1. **Thêm góc máy vào builder** (`api.views`), khoảng 12–18 góc khác hẳn nhau và dùng chung cho mọi tập của builder: toàn cảnh, trung cảnh từng bộ phận, cận chi tiết, từ dưới nhìn lên, từ trên xuống, mặt cắt theo hai trục, dolly bay dọc hoặc xuyên qua. Đổi `startDeg` của một vật tròn xoay hay đối xứng không tạo ra hình mới.
2. **Công trường sống:** đạo cụ `site_life` (`props/site_life.js`, xem chú thích đầu file): tốp thợ, máy xúc, xe bồn, xe ben, giàn giáo, đống vật liệu, cỡ thật. Đặt sát chỗ đang thi công rồi quay CẬN (cách 8–40 m), ví dụ `{"preset": "zoomDetail", "target": "life:3", "dir": [1,0.3,1], "fromDist": 25, "toDist": 10}`. Mỗi tập nên có 6–12 cảnh cận có người hoặc máy. Dùng `hide` để giấu ở cảnh công trình đã hoàn thành. Tập cổ đại đặt `"era": "ancient"`, không có máy móc.
3. **Sửa `parts` trong `episodes/<Mã>/episode.json`:** đổi `camera`, `progress`, `hide`. Giữ nguyên `overlays` (chữ, số, nguồn), `id` cảnh và số cảnh. Một cảnh dài có thể thêm hoặc bớt `parts`.
   Muốn cắt cảnh đúng câu: thêm `"say": "vài chữ đầu của câu"` vào phần cảnh (từ phần thứ hai trở đi), phần đó bắt đầu đúng lúc giọng đọc tới câu ấy. Không có `say` thì chia theo `weight`. Số to (`bignum`, `money`) tự hiện lúc giọng đọc tới con số.
4. Không sửa `script.md`, `sources.md`. Không gọi API trả phí.
5. **Tốc độ:** mỗi khung 1080p dưới khoảng 1 giây trên máy 4 nhân. Tập nào chậm hơn thì bỏ vẽ phần bị che, dùng `InstancedMesh`, giảm số tam giác (mẫu: hàm `draw` trong `builders/layered.js`).

## Dựng đúng dòng "// Hình:"

Mỗi cảnh trong `script.md` có dòng `// Hình: …` tả hình cần có. Đó là chuẩn để chấm bằng mắt. Kho đạo cụ kể chuyện dùng chung:

| type | Dùng cho |
|---|---|
| `bars` | Cột tiền, sản lượng, so sánh số: "biểu đồ cột 3D". Cột mờ `ghost` cho số ước tính. Chiều cao cột (`value`) phải đúng tỉ lệ theo sources.md, kể cả cột mờ và khi đổi đơn vị; không đặt chiều cao áng chừng, không để nhãn "?". Số trên cột phải đúng số lời đọc nói; `check_all.py` báo lỗi nếu script.md không có số đó. Cột chỉ mọc ở đoạn đầu tiên quay nó, các đoạn sau của cùng phần giữ nguyên |
| `village` | Làng, tái định cư, ruộng lúa, dân cư (`viet`, `modern`, `ancient`) |
| `site_life` | Tốp thợ, máy xúc, xe bồn, xe ben, giàn giáo |
| `giza_kit` | `boats` thuyền chở đá, `quarry` mỏ đá, `town` làng thợ có lò bánh |
| `ship` | Tàu hàng, sà lan, tàu hút cát, cần cẩu nổi |

Lỗi hay gặp khi chấm: thợ hoặc xe đứng trên mặt nước; nói lúc khởi công mà hình là công trình đã xong; mặt tối đen vì quay phía khuất nắng; máy sát quá không nhận ra vật gì; cùng một toàn cảnh quay lại nhiều lần dù khác góc.

## Giọng

`python3 tools/voice.py <Mã...>` đọc bằng giọng Hải Đăng, ghi `voice/<Mã>/`. Cần cài một lần skill vieneu-tts. Chạy nền trong lúc sửa hình.

## Kiểm tra cuối

`python3 tools/check_all.py <Mã...>` đạt, `python3 tools/shot_audit.py <Mã...>` đạt mục tiêu, `python3 tools/voice.py --check <Mã...>` đủ. Ghi kết quả vào `docs/requests/v2-<nhóm>.md`.

## Trời theo từng cảnh

Đặt `"sky"` ở một shot (cả cảnh) hoặc ở một phần trong `parts` của episode.json: `day` (mặc định), `golden` (nắng chiều, dùng cho "hoàng hôn", "bình minh"), `dusk` (chạng vạng đỏ), `storm` (trời bão), `night` (đêm). Vòm trời, mây, sương mù và nắng đổi theo.
Chỉ dùng khi dòng `// Hình:` trong script.md ghi như vậy; thường là hook, outro.

## Nguồn trên thẻ tiền

Mỗi overlay `money` có số phải có `"ref": "S7"` (hoặc `"S11 S12"`): mã dòng trong sources.md chứa đúng số đó, trùng mã lời đọc dẫn. `"source"` là tên nơi đăng ghi ở dòng ấy, hiện trên hình, không kèm [Sx]. `check_all.py` báo lỗi nếu thiếu hoặc lệch.
Nhãn cột trong `bars` phải đúng nghĩa của con số trong sources.md (ví dụ doanh thu không được ghi là chi phí).
