# Mô hình và đạo cụ cho XTN56–XTN110

Cả 55 tập mới đã có mô hình 3D, đạo cụ, bảng nguồn và kịch bản trong `episodes/XTNxx/`, giọng đọc (hơn 10 phút mỗi tập) trong `voice/XTNxx/`. Đã có phân cảnh trong `episode.json` và gói đăng (SRT, thumbnail, JSON) trong `youtube/XTNxx/`. Cả 55 phim đã dựng xong ngày 26/12/2026, 10–11 phút, Full HD; file MP4 không nằm trong repo vì tổng cộng hơn 6 GB.

Dựng lại một phim: ghi mã vào `render-queue.txt`, đẩy lên main, tải các khúc `chunks-<Mã>-*` rồi chạy `tools/make_film.py`.

- Khung chung: `kit/build.js` (hàm `assemble` cho builder, `piece` cho đạo cụ).
- 40 mô hình nhỏ giải thích nguyên lý: `props/demo_kit.js` (serpent, domeforce, iceslide, thermosyphon, fusion, rustcable, piping, stability, coins, deadline...). Mỗi món đứng riêng ở x = 6000.
- Góc máy trong `shots` đã qua bộ dò cảnh trống, cảnh phẳng, cảnh lặp và máy quay dưới đất (`tools/shot_audit.py`), rồi soi bảng ảnh từng tập.
- Hình là mô phỏng minh họa, đã đơn giản hoá; con số đưa vào phim phải lấy từ `sources.md`.
- Ảnh tổng: `previews/XTN56-110/`.

| Mã | Công trình | Builder | Đạo cụ riêng |
|---|---|---|---|
| XTN56 | Chichen Itza (El Castillo) | `stepped` / castillo (mới) | serpent, steps365 |
| XTN57 | Borobudur | `stepped` / borobudur (mới) | volcano |
| XTN58 | Hagia Sophia | `domed` / hagia (mới) | domeforce |
| XTN59 | Tử Cấm Thành | `palace` / forbidden (mới) | iceslide |
| XTN60 | Taj Mahal | `domed` / taj (mới) | elephants, coins |
| XTN61 | Kim tự tháp Mặt Trời (Teotihuacan) | `stepped` / teotihuacan (mới) | – |
| XTN62 | Göbekli Tepe | `tpillars` (mới) | flint |
| XTN63 | Thánh địa Mỹ Sơn | `chamtower` (mới) | resin |
| XTN64 | Kinh thành Huế | `layered` / wall (có sẵn) | hue_core, ancient_moat |
| XTN65 | Đền Parthenon | `greektemple` (mới) | woodcrane |
| XTN66 | Đền Abu Simbel (di dời 1964–1968) | `relocate` (mới) | sawblock, bars |
| XTN67 | Lâu đài Himeji | `palace` / himeji (mới) | dudbomb |
| XTN68 | Đô Giang Yển | `levee` (mới) | firecrack |
| XTN69 | Thành phố ngầm Derinkuyu | `undercity` (mới) | – |
| XTN70 | Nhà thờ Đức Bà Paris (tái thiết) | `gothic` / notredame (mới) | oakbeam |
| XTN71 | Sagrada Família | `gothic` / sagrada (mới) | prestress, deadline |
| XTN72 | Cầu Hoa Giang (Huajiang Grand Canyon) | `bridge` / suspension (có sẵn) | pilotcable |
| XTN73 | Đập Medog (hạ du Yarlung Tsangpo) | `pumped` / medog (mới) | water_turbine, bigbend, coins |
| XTN74 | Kênh Phù Nam Techo | `canal` / locks (có sẵn) | ship, ship, bars |
| XTN75 | Đập GERD | `dam` / gravity (có sẵn) | water_turbine, water_rcc, coins |
| XTN76 | Cầu Çanakkale 1915 | `bridge` / suspension (có sẵn) | ship |
| XTN77 | Hầm Fehmarnbelt | `tunnel` (có sẵn) | tunnel_traffic, water_drydock, water_drydock |
| XTN78 | Merdeka 118 | `facettower` (mới) | tower_soil |
| XTN79 | Lò nhiệt hạch ITER | `tokamak` (mới) | fusion, deadline, bars |
| XTN80 | Kính thiên văn ELT | `observatory` (mới) | mirrorseg |
| XTN81 | SoFi Stadium | `bigroof` / sofi (mới) | etfe |
| XTN82 | Sân bay Đại Hưng | `terminal` / daxing (mới) | bars |
| XTN83 | Marina Bay Sands | `skypark` (mới) | – |
| XTN84 | Đường sắt Thanh Hải – Tây Tạng | `permafrost` (mới) | thermosyphon, bars |
| XTN85 | Tàu sân bay USS Gerald R. Ford | `carrier` (mới) | emals, bars |
| XTN86 | Giàn khí Troll A | `platform` (mới) | slipform |
| XTN87 | Cảng Dương Sơn (Yangshan) | `coast` / port (mới) | agv, coins |
| XTN88 | Tượng Thống Nhất | `colossus` (mới) | bronzepanel |
| XTN89 | Thủ đô mới Nusantara | `capital` (mới) | deadline |
| XTN90 | Tháp Eiffel | `lattice` / eiffel (mới) | rivet, bars |
| XTN91 | Kho hạt giống Svalbard | `seedvault` (mới) | seedshelf |
| XTN92 | Đường sắt Lào Cai – Hà Nội – Hải Phòng | `linear` / hsr (có sẵn) | line_kit, bars |
| XTN93 | Đô thị lấn biển Cần Giờ | `coast` / cangio (mới) | coins, bars |
| XTN94 | SVĐ VinFast – Trống Đồng | `bigroof` / trongdong (mới) | bronzedrum |
| XTN95 | Sân bay Gia Bình | `airport` (có sẵn) | cdm |
| XTN96 | Cầu Tứ Liên | `bridge` / cablestayed (có sẵn) | climbform |
| XTN97 | Metro Nhổn – Ga Hà Nội (đoạn ngầm) | `tunnel` (có sẵn) | tbm, tbm, tunnel_traffic, station_fitout, tunnel_city, deadline, bars |
| XTN98 | Vành đai 3 TP.HCM | `linear` / expressway (có sẵn) | sandqueue |
| XTN99 | Thủy điện tích năng Bác Ái | `pumped` (mới) | pumpturbine |
| XTN100 | Điện hạt nhân Ninh Thuận 1 | `reactor` (mới) | corecatcher |
| XTN101 | Đường dây 500 kV mạch 3 | `lattice` / pylon (mới) | insulator |
| XTN102 | Nhà ga T3 Tân Sơn Nhất | `terminal` / t3 (mới) | tower_hall |
| XTN103 | Đường sắt Cát Linh – Hà Đông | `linear` / hsr (có sẵn) | deadline, bars |
| XTN104 | Cầu Morandi (Genoa) | `failbridge` / morandi (mới) | rustcable |
| XTN105 | The Line (NEOM) | `linecity` (mới) | shrinkline, bars |
| XTN106 | Cầu Quebec | `failbridge` / quebec (mới) | buckle |
| XTN107 | Đường sắt cao tốc California | `linear` / hsr (có sẵn) | deadline, bars |
| XTN108 | Chiến hạm Vasa | `warship` (mới) | stability, decktest, bars |
| XTN109 | Nhà hát Opera Sydney | `shells` (mới) | bars |
| XTN110 | Đập Teton | `earthdam` (mới) | piping, bars |
