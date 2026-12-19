# Hợp đồng builder và đạo cụ

Engine (`engine/stage.js`) nạp mọi thứ theo tên, nên thêm công trình mới **không cần sửa engine**.

## Builder: `builders/<tên>.js`

`episode.json` → `"building": { "builder": "<tên>", ...tham số }`. File phải có `export default function(params)` trả về:

| Trường | Bắt buộc | Ý nghĩa |
|---|---|---|
| `group` | có | `THREE.Group` của công trình, gốc ở (0,0,0), trục y lên, 1 đơn vị = 1 m (công trình quá lớn thì ghi `scale` trong params và ghi chú) |
| `setProgress(p)` | có | tiến độ thi công 0→1; **thuần** (cùng p ra cùng hình, gọi theo thứ tự bất kỳ) |
| `radius` | có | bán kính bao (m), dùng cho ánh sáng/bóng đổ |
| `topY` | có | độ cao đỉnh khi xong |
| `stages` | có | `[{id, label, from, to}]` các giai đoạn thi công theo tiến độ, ví dụ móng, thân, mái |
| `views` | có | `{tên: spec máy quay}` các góc máy đặt sẵn (preset trong `camera/presets.js`); nên có ít nhất `hero`, `wide`, `low`, `top`, `cut`, `frontier` |
| `frontier(p)` | nên có | `THREE.Vector3` điểm đang thi công ở tiến độ p (cho `zoomDetail` target `"frontier"`) |
| `setCut(c)` | nên có | mặt cắt: c = `{axis: 'x'|'z', offset}`, ẩn mọi thứ có toạ độ > offset; `null` = tắt. Preset `sectionCut` gọi hàm này mỗi khung (nên bỏ qua nếu c không đổi) |
| `heightAt(p)` | tuỳ | độ cao hiện tại |

Mẫu đầy đủ: `builders/layered.js`.

## Đạo cụ: `props/<type>.js`

`"props": [{ "id": "tbm1", "type": "<type>", "pos": [x,y,z], "rotY": 0, "scale": 1, ...tham số }]`. File phải có `export default function(p)` trả về `{ group, update(ctx), anchor?(i) }`.

- `p` có thêm `building` (api builder), `props` (đạo cụ đã tạo trước), `scene`.
- `update(ctx)`: ctx = `{ progress, t, u, shot }`; t là giây trong cảnh. Phải thuần theo ctx.
- `anchor(i)` trả `THREE.Vector3` để máy quay/nhãn bám vào (`"tbm1:0"`).
- Engine tự đặt `pos/rotY/scale`.

Đạo cụ dựng sẵn trong `kit/` (gọi thẳng theo type): `crane`, `dumpTruck`, `flatbedTruck`, `scaffold`, `worker`, `stone`, `sledge`, `straightRamp`, `haulTeams`, `crowd`, `blockPiles`.

## Cảnh (shot) trong episode.json

```json
{ "id": "rise", "dur": 8,
  "progress": "body",                    // tên giai đoạn, hoặc [0, 0.5], hoặc ["base", "top:end"]
  "camera": { "view": "hero", "sweep": 40 },  // góc máy có tên + ghi đè; hoặc spec preset đầy đủ; mặt cắt = view/preset sectionCut
  "hide": ["crowd"],                      // ẩn đạo cụ
  "overlays": [ ... ] }                   // xem overlays/overlays.js
```

`episode.json` có thể thêm `"stages"` và `"views"` riêng của tập; chúng ghi đè của builder.

Một cảnh có thể chia nhiều đoạn hình: `{ "id": "rise", "parts": [ {"weight": 1, ...trường shot}, {"weight": 2, ...} ] }`.
`tools/make_film.py` chia thời lượng cảnh theo `weight`, đặt điểm cắt vào khoảng lặng giữa hai câu lời dẫn.
`tools/api_shots.py` viết danh sách cảnh này từ `script.md` qua Claude API, chỉ dùng `stages`, `views`, đạo cụ mà engine báo (`node engine/render.mjs --ep <Mã> --info`).

## Thế giới

`"world": { "sky": "day|golden|dusk", "sun": [x,y,z], "terrain": { "type": "desert|grass|rock", "flatRadius", "river": {x,width} }, "fogNear", "fogFar" }`.

## Mặt cắt tô màu

`kit/section.js` → `addSectionCaps(group, clip)`: gọi một lần sau khi dựng xong, mặt bị cắt hiện màu cam đặc thay vì rỗng. `clip` là mảng mặt phẳng mà `setCut` cập nhật; nhớ gán `clippingPlanes` cho vật liệu cap trả về. Xem `builders/cruiseship.js`.

## Quy tắc

- Hình học thủ tục, không tải tệp ngoài, chạy được trên CPU (SwiftShader): dùng `InstancedMesh` khi có hàng nghìn khối; mỗi khung hình 1080p nên dưới 3 giây.
- Màu lấy từ `kit/materials.js` `PALETTE` (thêm màu mới ngay trong builder nếu cần, đừng sửa kit).
- Kích thước thật xấp xỉ, ghi số và nguồn ở đầu file builder hoặc trong `episode.json` (`building.note`).
- Kiểm tra: `node engine/render.mjs --ep <Mã> --shot <id> --at 0.5 --out renders/chk/x.jpg --w 960 --h 540`.
