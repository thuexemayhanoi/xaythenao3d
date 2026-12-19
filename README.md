# Xây Thế Nào 3D

Hệ thống làm phim cho kênh YouTube **Xây Thế Nào 3D**: phim mô phỏng 3D giải thích cách xây siêu công trình, tiếng Việt, 10–15 phút/tập.
- Hình ảnh: 3D sạch, màu tươi, có mặt cắt, máy quay bay quanh mô hình.
- Cách kể: mở bằng một câu hỏi, giữa tập có góc tiền bạc, kết bằng một con số ấn tượng.

Mọi thứ chạy trên CPU (three.js r187 headless qua Chromium SwiftShader), chỉ dùng công cụ miễn phí.

## Trạng thái

| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | kit/ + builder xếp lớp + camera/ + overlays/, khung mẫu XTN01 | **Xong, chờ duyệt** (`previews/step1/`) |
| 2 | Bản thử 60 giây XTN01 có giọng đọc (VieNeu-TTS) | Chưa làm |
| 3 | Full tập XTN01 12–15 phút | Chờ duyệt Bước 2 |

Chưa có: builder tầng lặp / nhịp cầu / đường hầm / đập, dây chuyền một lệnh (giọng → căn cảnh → render khúc → mix → .srt → thumbnail → Shorts → QA). Những phần này làm ở Bước 2–3.

## Cấu trúc

```
Xay The Nao 3D - 55 video dai.xlsx   nguồn gốc kế hoạch 55 tập (không chép tay)
kit/          đồ nghề 3D thủ tục dùng chung
  materials.js  bảng màu + vật liệu mờ kiểu Jared Owen
  worker.js     người thợ (đứng / đi / kéo / vác), mũ bảo hộ hoặc khăn
  crane.js      cần cẩu tháp (xoay cần, xe con, móc)
  truck.js      xe ben, xe tải sàn
  scaffold.js   giàn giáo ống + sàn ván
  stone.js      khối đá, xe trượt gỗ có dây kéo
  terrain.js    địa hình: sa mạc / cỏ / đá, sông, mặt bằng phẳng quanh công trường
  sky.js        bầu trời gradient + mặt trời + mây (day / golden / dusk)
  lighting.js   nắng có bóng đổ + ánh sáng trời
  site.js       đạo cụ theo tiến độ: đường dốc, đội kéo đá, đám đông, bãi đá
builders/
  layered.js    xếp lớp: kim tự tháp, tường thành; setProgress(0→1), mặt cắt nguyên khối
camera/
  presets.js    orbit (bay quanh), dolly, zoomDetail (đẩy vào chi tiết), sectionCut (mặt cắt)
overlays/       tiêu đề, thẻ tiền bạc, bản đồ quốc gia, mốc thời gian, nhãn 3D, số lớn,
                nhãn "Mô phỏng minh họa" (tự thêm cho mọi cảnh của nhóm "Siêu dự án Việt Nam")
engine/
  page.html, stage.js   dựng cảnh từ episode.json, window.renderAt(shot, u) tất định
  render.mjs            chụp khung 1920×1080 bằng Chromium headless
  showcase.json         cảnh trưng bày bộ đồ nghề
episodes/<Mã>/  episode.json (meta từ Excel + công trình + cảnh), script.md, sources.md
tools/
  excel_sync.py         Excel → 55 thư mục tập, cập nhật cột Trạng thái
previews/       ảnh duyệt theo từng bước
```

## Cài đặt

```sh
npm install                 # three 0.187, font Be Vietnam Pro, bản đồ world-atlas
pip install openpyxl        # cho tools/excel_sync.py
```
Cần Chromium của Playwright (`require('playwright')`). Nếu Playwright nằm chỗ khác, đặt `PLAYWRIGHT_PATH`.

## Render thử

```sh
node engine/render.mjs --ep XTN01 --shot hero --at 0.5 --out renders/hero.png     # 1 khung
node engine/render.mjs --ep XTN01 --shot ramp --frames 90 --outdir renders/ramp   # chuỗi khung
node engine/render.mjs --json /engine/showcase.json --shot kit                    # bộ đồ nghề
```
`--at` là vị trí trong cảnh (0 = đầu, 1 = cuối). Một khung 1080p mất khoảng 1–5 giây trên CPU.

## Tạo tập mới

1. **Excel trước.** Thêm hoặc sửa dòng trong `Xay The Nao 3D - 55 video dai.xlsx` (Mã, Công trình, Tiêu đề, Góc tiền bạc, Cần kiểm chứng…).
2. **Đồng bộ:** `python3 tools/excel_sync.py`. Lệnh này tạo `episodes/<Mã>/` cho tập mới và làm mới khối `meta` trong mọi `episode.json`. Nó không ghi đè script.md, sources.md hay phần cảnh đã viết.
3. **Nguồn trước kịch bản.** Điền `sources.md`: mỗi con số một dòng [Sx], kèm link và ghi chú độ tin cậy. Bắt đầu từ cột "Cần kiểm chứng". Con số nào không có trong sources.md thì không được vào kịch bản hay lên hình.
4. **Công trình:** trong `episode.json` đặt `world` (bầu trời, nắng, địa hình) và `building`, ví dụ:
   ```json
   "building": { "builder": "layered", "shape": "pyramid", "base": 230.3, "height": 146.6, "courses": 48 }
   "building": { "builder": "layered", "shape": "wall", "path": [[-60,0],[0,20],[60,0]], "height": 8, "courses": 12 }
   ```
5. **Đạo cụ** (`props`): `straightRamp`, `haulTeams`, `crowd`, `blockPiles`, `crane`, `dumpTruck`, `flatbedTruck`, `scaffold`, `worker`, `stone`, `sledge`. Mỗi đạo cụ có `id`, `pos`, `rotY`.
6. **Cảnh** (`shots`): mỗi cảnh có `id`, `dur` (giây), `progress: [đầu, cuối]` (tiến độ thi công 0→1), `camera` (preset + tham số), `overlays`, `hide` (id đạo cụ cần ẩn). Camera nhận điểm tên như `"teams:3"` (đội kéo số 3) hoặc `"frontier"` (khối đang đặt).
7. **Render thử** từng cảnh bằng `engine/render.mjs`. Xem ảnh rồi mới render dài.
8. **Trạng thái:** `python3 tools/excel_sync.py --status <Mã> "Đang dựng"` (Chưa làm / Kịch bản / Đang dựng / Đã đăng).

## Quy tắc nội dung

- Excel là nguồn gốc của danh sách tập. Không chép tay danh sách sang nơi khác.
- Mọi con số trong script.md và overlay phải có mã [Sx] trong sources.md.
- Giả thuyết (ví dụ cách dựng đường dốc) phải gắn nhãn "Giả thuyết" hoặc "mô phỏng minh họa".
- Tập nhóm "Siêu dự án Việt Nam" luôn có nhãn "Mô phỏng minh họa" (engine tự thêm). Bản đồ Việt Nam luôn có Q.đ. Hoàng Sa và Trường Sa.
- Font Be Vietnam Pro, bản đồ Natural Earth qua world-atlas, three.js đều miễn phí cho mục đích thương mại.
