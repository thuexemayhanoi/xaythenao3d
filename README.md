# Xây Thế Nào 3D

Hệ thống làm phim cho kênh YouTube **Xây Thế Nào 3D**: phim mô phỏng 3D giải thích cách xây siêu công trình, tiếng Việt, 10–15 phút/tập.
- Hình ảnh: 3D sạch, màu tươi, có mặt cắt, máy quay bay quanh mô hình.
- Cách kể: mở bằng một câu hỏi, giữa tập có góc tiền bạc, kết bằng một con số ấn tượng.

Mọi thứ chạy trên CPU (three.js r187 headless qua Chromium SwiftShader), chỉ dùng công cụ miễn phí.

## Trạng thái

| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | kit/ + builder xếp lớp + camera/ + overlays/, khung mẫu XTN01 | Xong, đã duyệt (`previews/step1/`) |
| 2 | Bản thử 60 giây XTN01 có giọng đọc (VieNeu-TTS, giọng Thiện Minh) | **Xong, chờ duyệt** (`previews/step2/`) |
| 3 | Full tập XTN01 12–15 phút | Chờ duyệt Bước 2 |

Chưa có: builder tầng lặp / nhịp cầu / đường hầm / đập; cắt Shorts 9:16 (cần bố cục chữ dọc riêng). Làm ở Bước 3.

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
  make_film.py          dây chuyền một lệnh: kịch bản → MP4 (xem dưới)
  api_write.py          viết sources.md → script.md + seo.md bằng Claude API (xem dưới)
  script_check.py       kiểm nguồn [Sx], cấu trúc cảnh, độ dài lời đọc (dùng chung)
logs/api_usage.jsonl  token và chi phí từng lần gọi API
assets/music/   nhạc nền kèm nguồn và giấy phép (README.md)
build/          file trung gian của dây chuyền (không commit)
previews/       ảnh duyệt theo từng bước
```

## Cài đặt

```sh
npm install                 # three 0.187, font Be Vietnam Pro, bản đồ world-atlas
pip install openpyxl        # cho tools/excel_sync.py
```
Giọng đọc: cài skill vieneu-tts một lần (`sh <skill>/scripts/install.sh`, venv ở `~/.vieneu-tts`). Nếu skill nằm chỗ khác, đặt `VIENEU_SKILL` và `VIENEU_PY`. Cần FFmpeg.
Cần Chromium của Playwright (`require('playwright')`). Nếu Playwright nằm chỗ khác, đặt `PLAYWRIGHT_PATH`.

## Render thử

```sh
node engine/render.mjs --ep XTN01 --shot map --at 0.5 --out renders/map.png       # 1 khung
node engine/render.mjs --ep XTN01 --shot ramp --frames 90 --outdir renders/ramp   # chuỗi khung
node engine/render.mjs --json /engine/showcase.json --shot kit                    # bộ đồ nghề
```
`--at` là vị trí trong cảnh (0 = đầu, 1 = cuối). Một khung 1080p mất khoảng 1–5 giây trên CPU.

## Viết chữ bằng Claude API

Phần chữ (nguồn, kịch bản, tiêu đề/mô tả SEO, ý tưởng Shorts) do `tools/api_write.py` viết qua Claude API, không viết tay trong phiên Claude Code.

```sh
pip install anthropic openpyxl
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .env       # .env đã nằm trong .gitignore, không bao giờ commit
python3 tools/api_write.py --ep XTN01 --dry-run   # ước tính token và chi phí, không gửi gì
python3 tools/api_write.py --ep XTN01             # chạy thử 1 tập (gọi trực tiếp)
python3 tools/api_write.py --priority A           # 10 tập ưu tiên A qua Message Batches (rẻ 50%)
python3 tools/api_write.py --all                  # cả 55 tập qua Message Batches
```
Tùy chọn: `--model` (mặc định `claude-sonnet-5-5`), `--batch` (dùng Batches cả khi 1 tập), `--force` (viết lại tập đã có script.md), `--no-commit`.

Mỗi tập chạy hai bước:
1. **Nguồn trước:** đọc dòng Excel + `episode.json`, bật web search, viết `sources.md` (mỗi con số một dòng [Sx] kèm link). Nếu đã có bảng nguồn thì giữ mã cũ, chỉ sửa và thêm. Tự kiểm: đủ dòng, dòng nào cũng có link, link phải xuất hiện trong kết quả tìm kiếm của lần chạy đó (không có thì cảnh báo).
2. **Kịch bản + SEO:** viết `script.md` 12–15 phút theo khung hook (câu hỏi) → các phần thi công (cảnh khớp shot có sẵn, mỗi cảnh có dòng `// Hình:` mô tả hình 3D cần dựng) → `money` (góc tiền bạc) → `outro` (con số), và `seo.md` (3 tiêu đề, mô tả, chương, tag, 3 ý tưởng Shorts).

`script_check.py` kiểm kịch bản: mọi câu có số đều có [Sx] nằm trong sources.md, cấu trúc hook/money/outro, cảnh hook có câu hỏi, độ dài ước tính 12–15 phút. Còn lỗi thì gửi lại cho model sửa một lượt. Tập đạt được ghi vào `episodes/<Mã>/`, cột Trạng thái trong Excel thành "Kịch bản", rồi commit cả lô. Bản nháp thô của mọi lần gọi nằm ở `build/api/` (không commit).

Tiết kiệm: phần hướng dẫn chung nằm trong system prompt có prompt caching; chạy nhiều tập thì dùng Message Batches (giảm 50% tiền token, web search $10/1.000 lượt không giảm). Lỗi bị từ chối khi gọi trực tiếp có fallback phía server (`fallbacks: "default"`); Batches không hỗ trợ fallback nên tập bị từ chối sẽ báo lỗi để chạy lại.

## Làm phim bằng một lệnh

```sh
python3 tools/make_film.py --ep XTN01 --script episodes/XTN01/test60.md --out previews/step2/XTN01_test60.mp4
```
Các bước lệnh này chạy:
1. Kiểm tra nguồn: mọi mã [Sx] phải có trong `sources.md`, mọi câu có con số phải có mã. Thiếu thì QA báo CHƯA ĐẠT.
2. Bỏ mã [Sx] rồi đọc bằng VieNeu-TTS (mặc định giọng Thiện Minh, `--voice` để đổi). Ra `narration.wav`, `captions.srt`, `timeline.json`.
3. Căn cảnh theo giọng: `# Cảnh <id>` trong kịch bản là id shot trong `episode.json`. Cảnh kéo dài từ lúc câu đầu của nó bắt đầu tới lúc cảnh sau bắt đầu, cảnh cuối thêm 1,5 giây.
4. Render 1920×1080, 30 fps, chia khúc 120 khung, chạy song song (`--workers`). Khúc đã render được giữ lại, chạy lại lệnh chỉ làm phần còn thiếu.
5. Nhạc nền (`assets/music/`) tự nối cho đủ dài, mờ dần ở cuối, thêm tiếng "vút" nhẹ ở mỗi lần chuyển cảnh. Nhạc tự hạ khi có giọng, master −14 LUFS.
6. Xuất `<tên>.mp4`, `<tên>.srt` (phụ đề lấy từ chính kịch bản, khớp thời gian với giọng), `<tên>_thumb.jpg` (khung có tiêu đề), `<tên>_qa.md`.

QA kiểm tra: 1920×1080, 30 fps, thời lượng khớp giọng, −14 LUFS ±1, true peak, có phụ đề, QA giọng đọc, nguồn số liệu. Mã thoát 0 = đạt, 2 = chưa đạt.

Thời gian trên máy 4 nhân: render khoảng 1 khung/giây, tức 1 phút phim mất khoảng 30 phút (bản thử 65 giây: 33 phút). Tập 13 phút ước chừng 6–7 giờ. Thumbnail hiện là khung tiêu đề cắt từ phim; thumbnail thiết kế riêng làm ở Bước 3.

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
8. **Kịch bản đọc:** viết `script.md` theo định dạng VieNeu (`# Cảnh <id>` mở cảnh, `[voice=Thiện Minh]`, `//` ghi chú), con số kèm [Sx]. Ví dụ: `episodes/XTN01/test60.md`. Rồi chạy `tools/make_film.py`.
9. **Trạng thái:** `python3 tools/excel_sync.py --status <Mã> "Đang dựng"` (Chưa làm / Kịch bản / Đang dựng / Đã đăng).

## Quy tắc nội dung

- Excel là nguồn gốc của danh sách tập. Không chép tay danh sách sang nơi khác.
- Mọi con số trong script.md và overlay phải có mã [Sx] trong sources.md.
- Giả thuyết (ví dụ cách dựng đường dốc) phải gắn nhãn "Giả thuyết" hoặc "mô phỏng minh họa".
- Tập nhóm "Siêu dự án Việt Nam" luôn có nhãn "Mô phỏng minh họa" (engine tự thêm). Bản đồ Việt Nam luôn có Q.đ. Hoàng Sa và Trường Sa.
- Font Be Vietnam Pro, bản đồ Natural Earth qua world-atlas, three.js đều miễn phí cho mục đích thương mại.
- Giọng đọc là AI (VieNeu-TTS, nhãn AI có sẵn trong metadata). Theo Luật Trí tuệ nhân tạo 134/2025/QH15, khi đăng phải ghi rõ trong mô tả video hoặc chữ trên hình.
- Nhạc nền chỉ dùng bản có nguồn và giấy phép ghi trong `assets/music/README.md`.
