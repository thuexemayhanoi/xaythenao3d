# Xây Thế Nào 3D

Hệ thống làm phim cho kênh YouTube **Xây Thế Nào 3D**: phim mô phỏng 3D giải thích cách xây siêu công trình, tiếng Việt, 10–15 phút/tập.
- Hình ảnh: 3D sạch, màu tươi, có mặt cắt, máy quay bay quanh mô hình.
- Cách kể: mở bằng một câu hỏi, giữa tập có góc tiền bạc, kết bằng một con số ấn tượng.

Mọi thứ chạy trên CPU (three.js r187 headless qua Chromium SwiftShader), chỉ dùng công cụ miễn phí.

## Dây chuyền 55 tập (chạy hàng loạt)

```sh
python3 tools/status.py                        # tiến độ cả 55 tập
python3 tools/api_write.py --all               # nguồn + lời dẫn + SEO cho mọi tập chưa có (Claude API, Batches)
python3 tools/api_shots.py --all               # lời dẫn → danh sách cảnh 3D cho mọi tập có mô hình (Claude API, Batches)
python3 tools/status.py --queue 20             # 20 tập sẵn sàng → render-queue.txt
git add render-queue.txt && git commit -m "Render" && git push origin HEAD:main   # chỉ main mới render: GitHub Actions chia máy song song, ra các khúc hình (artifact chunks-<Mã>-*)
```

Giọng thuyết minh đã chốt: **Hải Đăng** (VieNeu-TTS), không nhắc tên giọng trong phim, xem [docs/GIONG_THUYET_MINH.md](docs/GIONG_THUYET_MINH.md). Đọc giọng bằng `python3 tools/voice.py <Mã>`, `make_film.py` tự lồng vào. Tập chưa có giọng thì lời dẫn hiện thành chữ ở đáy khung (đủ lâu để đọc, 17 ký tự/giây), kèm nhạc nền và tiếng chuyển cảnh. Có người thật đọc thì thu mỗi cảnh một file `<id cảnh>.wav` rồi thêm `--voice-dir`.

| Nhóm công trình | Builder | Tập |
|---|---|---|
| Xếp lớp (kim tự tháp, tường thành) | `layered` | XTN01, XTN02, XTN14 |
| Sân bay | `airport` | XTN41, XTN49 |
| Trạm vũ trụ | `station` | XTN25 |
| Tàu biển (ụ khô) | `cruiseship` | XTN29 |
| Tòa tháp, sân vận động, thành phố | phiên song song `claude/xtn-c1-towers` | 9 tập |
| Cầu, đường sắt, cao tốc | phiên song song `claude/xtn-c2-bridges` | 11 tập |
| Đường hầm | phiên song song `claude/xtn-c3-tunnels` | 10 tập |
| Đập, kênh đào, lấn biển | phiên song song `claude/xtn-c4-water` | 9 tập |
| Kỳ quan cổ đại còn lại | phiên song song `claude/xtn-c5-ancient` | 11 tập |

Builder mới theo `docs/BUILDER_CONTRACT.md`; engine tự nạp theo tên, không cần sửa engine.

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
  section.js    tô màu mặt cắt (cap) cho mọi builder
builders/       mỗi file một loại công trình, export default, có stages + views (docs/BUILDER_CONTRACT.md); XTN56–XTN110: docs/MO_HINH_56_110.md
  layered.js    xếp lớp: kim tự tháp, tường thành
  airport.js    sân bay: san lấp → đường băng → cột, sàn → mái (hoa sen / phẳng) → kính, tháp, máy bay
  station.js    trạm vũ trụ: từng mô-đun bay tới ghép, cánh pin mở ra, Trái Đất bên dưới
  cruiseship.js tàu biển: ghép khối trong ụ khô → boong → hoàn thiện → bơm nước, tàu nổi
props/          đạo cụ riêng (export default), nạp theo "type"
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
  api_shots.py          script.md → danh sách cảnh 3D trong episode.json bằng Claude API
  script_check.py       kiểm nguồn [Sx], cấu trúc cảnh, thời gian hiện chữ (dùng chung)
  status.py             tiến độ 55 tập, xếp hàng render
.github/workflows/render.yml  render hàng loạt trên GitHub Actions (đẩy render-queue.txt)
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
Cần FFmpeg (có libx264).
Cần Chromium của Playwright (`require('playwright')`). Nếu Playwright nằm chỗ khác, đặt `PLAYWRIGHT_PATH`.

## Render thử

```sh
node engine/render.mjs --ep XTN01 --shot map --at 0.5 --out renders/map.png       # 1 khung
node engine/render.mjs --ep XTN01 --shot ramp --frames 90 --outdir renders/ramp   # chuỗi khung
node engine/render.mjs --json /engine/showcase.json --shot kit                    # bộ đồ nghề
```
`--at` là vị trí trong cảnh (0 = đầu, 1 = cuối). Một khung 1080p mất khoảng 1–5 giây trên CPU.

## Viết chữ bằng Claude API

Phần chữ (nguồn, kịch bản, tiêu đề/mô tả SEO) do `tools/api_write.py` viết qua Claude API, không viết tay trong phiên Claude Code.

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
2. **Kịch bản + SEO:** viết `script.md` 12–15 phút theo khung hook (câu hỏi) → các phần thi công (cảnh khớp shot có sẵn, mỗi cảnh có dòng `// Hình:` mô tả hình 3D cần dựng) → `money` (góc tiền bạc) → `outro` (con số), và `seo.md` (3 tiêu đề, mô tả, chương, tag).

`script_check.py` kiểm kịch bản: mọi câu có số đều có [Sx] nằm trong sources.md, cấu trúc hook/money/outro, cảnh hook có câu hỏi, độ dài ước tính 12–15 phút. Còn lỗi thì gửi lại cho model sửa một lượt. Tập đạt được ghi vào `episodes/<Mã>/`, cột Trạng thái trong Excel thành "Kịch bản", rồi commit cả lô. Bản nháp thô của mọi lần gọi nằm ở `build/api/` (không commit).

Tiết kiệm: phần hướng dẫn chung nằm trong system prompt có prompt caching; chạy nhiều tập thì dùng Message Batches (giảm 50% tiền token, web search $10/1.000 lượt không giảm). Lỗi bị từ chối khi gọi trực tiếp có fallback phía server (`fallbacks: "default"`); Batches không hỗ trợ fallback nên tập bị từ chối sẽ báo lỗi để chạy lại.

## Kịch bản → cảnh 3D

```sh
python3 tools/api_shots.py --ep XTN01 --sheet   # 1 tập, kèm ảnh duyệt previews/shots/XTN01.jpg
python3 tools/api_shots.py --all                # mọi tập có script.md và mô hình 3D, qua Batches
```
Engine báo công trình có những giai đoạn, góc máy, đạo cụ nào (`node engine/render.mjs --ep <Mã> --info`); model chỉ được chọn trong đó. Mỗi cảnh chia 1–4 đoạn hình. Tự kiểm tên giai đoạn/góc máy/đạo cụ, loại chữ trên hình, và mọi con số trên hình phải có trong lời dẫn của cảnh. Sai thì gửi lại sửa một lượt. Khoảng $0,1–0,2 một tập.

## Làm phim bằng một lệnh

```sh
python3 tools/make_film.py --ep XTN01 --out renders/XTN01/XTN01.mp4                          # lời dẫn hiện chữ
python3 tools/make_film.py --ep XTN01 --out renders/XTN01/XTN01.mp4 --voice-dir thu_am/XTN01  # giọng người thật
```
1. Kiểm tra nguồn: mọi mã [Sx] phải có trong `sources.md`, mọi câu có con số phải có mã.
2. Căn thời gian: mỗi câu lời dẫn hiện đủ lâu để đọc; cảnh dài bằng tổng các câu. Có `--voice-dir` thì cảnh dài theo file thu.
3. Cảnh nhiều đoạn hình được chia theo `weight`, điểm cắt rơi vào khoảng giữa hai câu.
4. Render 1920×1080, 30 fps, chia khúc 120 khung, chạy song song (`--workers`). Khúc đã render được giữ lại. `--shard i/n` chỉ render phần thứ i trên n máy.
5. Nhạc nền tự nối cho đủ dài, tiếng "vút" nhẹ ở mỗi lần chuyển cảnh, master −14 LUFS (hai lượt, không bơm âm lượng).
6. Xuất `<tên>.mp4`, `<tên>.srt`, `<tên>_thumb.jpg` (khung tiêu đề, không có dải lời dẫn), `<tên>_qa.md`.

QA: 1920×1080, 30 fps, thời lượng, −14 LUFS ±1, true peak, phụ đề, không giọng AI, nguồn số liệu. Mã thoát 0 = đạt, 2 = chưa đạt.

Thời gian: khoảng 1 khung/giây trên 4 nhân, tập 13 phút khoảng 6–7 giờ một máy. Trên GitHub Actions mỗi tập chia 10 máy (mặc định), xong trong khoảng 10–20 phút nếu đủ máy. Lô đẩy bằng `render-queue.txt` chỉ render khúc (giữ 30 ngày): tải hết `chunks-<Mã>-*` vào `build/<Mã>/script/chunks/` rồi chạy `tools/make_film.py` để ghép. Muốn GitHub ghép luôn ra MP4 thì dùng Actions → Render phim → Run workflow (MP4 ở mục Artifacts, giữ 90 ngày).

## Gói đăng YouTube

`youtube/<Mã>/` có phụ đề `.srt`, ảnh bìa `_thumbnail.jpg` và metadata `.json` (tiêu đề, mô tả có mốc chương, thẻ tag, hashtag) cho cả 110 tập. Cách dùng và làm lại: [youtube/README.md](youtube/README.md).

## Tạo tập mới

1. **Excel trước.** Thêm hoặc sửa dòng trong `Xay The Nao 3D - 55 video dai.xlsx` (Mã, Công trình, Tiêu đề, Góc tiền bạc, Cần kiểm chứng…).
2. **Đồng bộ:** `python3 tools/excel_sync.py`. Lệnh này tạo `episodes/<Mã>/` cho tập mới và làm mới khối `meta` trong mọi `episode.json`. Nó không ghi đè script.md, sources.md hay phần cảnh đã viết.
3. **Nguồn trước kịch bản.** Điền `sources.md`: mỗi con số một dòng [Sx], kèm link và ghi chú độ tin cậy. Bắt đầu từ cột "Cần kiểm chứng". Con số nào không có trong sources.md thì không được vào kịch bản hay lên hình.
4. **Công trình:** trong `episode.json` đặt `world` (bầu trời day/golden/dusk/space, nắng, địa hình) và `building` (builder nào có sẵn: xem bảng trên), ví dụ:
   ```json
   "building": { "builder": "layered", "shape": "pyramid", "base": 230.3, "height": 146.6, "courses": 48 }
   "building": { "builder": "layered", "shape": "wall", "path": [[-60,0],[0,20],[60,0]], "height": 8, "courses": 12 }
   ```
5. **Đạo cụ** (`props`): `straightRamp`, `haulTeams`, `crowd`, `blockPiles`, `crane`, `dumpTruck`, `flatbedTruck`, `scaffold`, `worker`, `stone`, `sledge`. Mỗi đạo cụ có `id`, `pos`, `rotY`.
6. **Cảnh** (`shots`): mỗi cảnh có `id`, `dur` (giây), `progress: [đầu, cuối]` (tiến độ thi công 0→1), `camera` (preset + tham số), `overlays`, `hide` (id đạo cụ cần ẩn). Camera nhận điểm tên như `"teams:3"` (đội kéo số 3) hoặc `"frontier"` (khối đang đặt).
7. **Render thử** từng cảnh bằng `engine/render.mjs`. Xem ảnh rồi mới render dài.
8. **Chữ và cảnh:** `tools/api_write.py --ep <Mã>` (nguồn, lời dẫn, SEO), rồi `tools/api_shots.py --ep <Mã> --sheet` (cảnh 3D). Rồi `tools/make_film.py` hoặc đưa vào `render-queue.txt`.
9. **Trạng thái:** `python3 tools/excel_sync.py --status <Mã> "Đang dựng"` (Chưa làm / Kịch bản / Đang dựng / Đã đăng).

## Quy tắc nội dung

- Excel là nguồn gốc của danh sách tập. Không chép tay danh sách sang nơi khác.
- Mọi con số trong script.md và overlay phải có mã [Sx] trong sources.md.
- Giả thuyết (ví dụ cách dựng đường dốc) phải gắn nhãn "Giả thuyết" hoặc "mô phỏng minh họa".
- Tập nhóm "Siêu dự án Việt Nam" luôn có nhãn "Mô phỏng minh họa" (engine tự thêm). Bản đồ Việt Nam luôn có Q.đ. Hoàng Sa và Trường Sa.
- Font Be Vietnam Pro, bản đồ Natural Earth qua world-atlas, three.js đều miễn phí cho mục đích thương mại.
- Lời dẫn do Claude API soạn, giọng đọc là TTS: mô tả video ghi "Giọng đọc và lời dẫn có sử dụng AI", không nêu tên giọng (Luật Trí tuệ nhân tạo 134/2025/QH15).
- Nhạc nền chỉ dùng bản có nguồn và giấy phép ghi trong `assets/music/README.md`.
