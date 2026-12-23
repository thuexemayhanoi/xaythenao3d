# XTN52 Big Dig (nhận từ C2, đợt 2): góc máy theo dòng "// Hình:" của script.md. Không sửa builders/tunnel.js.
# Khối mô hình: x -350..350, z -130..0 (nửa z>0 đã cắt bỏ), mặt đất y=0, đáy -60. Hố đào z -20..20 giữa hai tường vây,
# hộp hầm hai ô y≈-12,5, cao tốc trên cao z=0, y=15. Máy quay chỉ đặt phía +z nhìn vào mặt cắt z=0, hoặc phía +x của một
# mặt cắt x (nhìn về -x), để khối mô hình kín khung (không lộ nền xa).
from c1_apply import bars_view
H = 26
def bars(i, x, items):
    return {"id": i, "type": "bars", "pos": [x, 0, -34], "height": H, "items": items}
PROPS = [
 bars("barsMoney", -240, [{"value": 2.8, "text": "~2,8 tỷ USD", "label": "dự toán ban đầu (1982)"}, {"value": 5.8, "text": "~6 tỷ USD", "label": "dự toán khi khởi công"},
                          {"value": 10.8, "text": "10,8 tỷ USD", "label": "trần ngân sách năm 2000"}, {"value": 14.798, "text": "~14,8 tỷ USD", "label": "khi hoàn thành (5/2007)"}]),
 bars("barsPayers", 250, [{"value": 8.549, "text": "8,549 tỷ USD", "label": "liên bang (~58%)"}, {"value": 6.25, "text": "~6,2 tỷ USD", "label": "bang và địa phương"}]),
 bars("barsFinal", -240, [{"value": 2.8, "text": "~2,8 tỷ USD", "label": "dự toán 1982 (giá danh nghĩa)"}, {"value": 14.798, "text": "14,798 tỷ USD", "label": "chi phí xây khi xong (5/2007)"}]),
 bars("barsInterest", 250, [{"value": 14.8, "text": "14,8 tỷ USD", "label": "chi phí xây"}, {"value": 24.3, "text": "~24,3 tỷ USD", "label": "gồm lãi vay, cam kết giao thông công cộng (2012)"}]),
 {"id": "panel", "type": "tower_block", "pos": [-40, 0, -9], "size": [10, 0.5, 7], "color": 9474192, "fall": [-7.9, -16.6], "tilt": 0.5},
 {"id": "bolts", "type": "tower_block", "pos": [-40, -7.0, -9], "size": [10.5, 0.25, 0.25], "color": 13936170},
]
PIPES = []
for i, (x, y, c, d) in enumerate([(32, -1.8, 2010066, 2.4), (38, -3.6, 15435844, 1.4), (45, -1.6, 6316128, 3.0), (52, -4.2, 3382071, 1.8), (57, -2.2, 15435844, 1.2),
                                  (63, -3.0, 2010066, 2.0), (70, -1.5, 6316128, 2.6), (76, -4.0, 3382071, 1.5), (83, -2.4, 2010066, 2.2), (90, -1.7, 15435844, 1.3)]):
    PIPES.append(f"pipe{i}")
    PROPS.append({"id": f"pipe{i}", "type": "tower_block", "shape": "tank", "rotY": 90, "pos": [x, y, -30], "size": [60, d, d], "color": c})
for i, (z, c) in enumerate([(-6, 2010066), (-12, 15435844), (-17, 6316128)]):
    PIPES.append(f"main{i}"); PROPS.append({"id": f"main{i}", "type": "tower_block", "shape": "tank", "pos": [-20, -2.2 - i * 0.6, z], "size": [400, 1.1, 1.1], "color": c})
DEFAULT_HIDE = ["panel", "bolts"] + PIPES
def X(off, cy=-8, r=60, h=4, deg=80, sweep=10, fov=45):
    return {"preset": "sectionCut", "axis": "x", "cutFrom": off, "cutTo": off, "center": [off, cy, -12], "radius": r, "height": h, "startDeg": deg, "sweep": sweep, "fov": fov}
def Z(cx, cy=-8, r=120, h=12, deg=-12, sweep=14, fov=42, cz=-10):
    return {"preset": "sectionCut", "axis": "z", "cutFrom": 0, "cutTo": 0, "center": [cx, cy, cz], "radius": r, "height": h, "startDeg": deg, "sweep": sweep, "fov": fov}
VIEWS = {
 "xA": X(20), "xB": X(-120, cy=-4, r=90, h=14, deg=70), "xC": X(160, cy=-12, r=45, h=2, deg=88, fov=50), "xHigh": X(-40, cy=0, r=120, h=60, deg=65, sweep=12),
 "xLow": X(260, cy=-14, r=38, h=0, deg=95, fov=55), "xUp": X(-200, cy=4, r=70, h=-6, deg=75, fov=50),
 "zA": Z(-40), "zB": Z(60, cy=-14, r=60, h=6, deg=20, sweep=12, fov=45), "zWide": Z(0, cy=5, r=210, h=60, deg=25, sweep=12, cz=-40),
 "zLow": Z(-180, cy=-20, r=80, h=-4, deg=-20, fov=48), "zDeep": Z(120, cy=-30, r=90, h=-6, deg=8, fov=48), "zHigh": Z(-100, cy=10, r=170, h=110, deg=-8, sweep=10, cz=-50),
 "tun": {"preset": "dolly", "from": [-200, -14, -9], "to": [-110, -14, -9], "target": [0, -14, -9], "fov": 55},
 "pipesV": Z(60, cy=-3, r=34, h=2, deg=8, sweep=10, fov=45, cz=-4),
 "lifeAV": {"preset": "zoomDetail", "target": "lifeA:0", "dir": [0.3, 0.5, 1], "fromDist": 34, "toDist": 20},
 "lifeBV": {"preset": "zoomDetail", "target": "lifeB:0", "dir": [-0.4, 0.45, 1], "fromDist": 34, "toDist": 20},
 "xPanel": X(-36, cy=-12, r=26, h=1, deg=82, sweep=8, fov=50),
 "tunPanel2": {"preset": "dolly", "from": [-10, -14, -9], "to": [-22, -14, -9], "target": [-40, -10, -9], "fov": 55},
 "tunPanel": {"preset": "dolly", "from": [-80, -13, -9], "to": [-62, -13, -9], "target": [-40, -10, -9], "fov": 55},
}
for b, d in {"barsMoney": -10, "barsPayers": 12, "barsFinal": 18, "barsInterest": -16}.items():
    VIEWS[b] = bars_view(b, H, d)
NT = ["cars"]
S = lambda *ids, **k: {"show": list(ids), **k}
MAP = {
 "hook": [("xHigh", 0.4, 0.42), ("xA", 0.42, 0.46), ("zA", 0.46, 0.5)],
 "map": [("zHigh", 1, 1), ("zWide", 1, 1)],
 "elevated": [("xUp", 0, 0), ("zA", 0, 0, {"startDeg": 10}), ("xB", 0, 0)],
 "problem": [("xHigh", 0, 0, {"startDeg": 95}), ("zWide", 0, 0, {"startDeg": -20}), ("xC", 0.02, 0.02)],
 "plan": [("zHigh", 0.02, 0.04, {"startDeg": 15}), ("xB", 0.04, 0.05, {"startDeg": 55})],
 "scale": [("pipesV", 0.03, 0.03, S(*PIPES)), ("zB", 0.04, 0.04, S(*PIPES, startDeg=-10)), ("zWide", 0.05, 0.05, {"startDeg": 40})],
 "slurry": [("xA", 0.08, 0.12, {"startDeg": 70}), ("lifeAV", 0.12, 0.16), ("xA", 0.15, 0.2, {"startDeg": 100})],
 "wall": [("zDeep", 0.2, 0.2), ("xLow", 0.2, 0.3)],
 "underpin": [("xUp", 0.15, 0.25, {"startDeg": 95}), ("xB", 0.2, 0.3, {"startDeg": 85}), ("zA", 0.25, 0.32, {"startDeg": 25})],
 "dig": [("xA", 0.32, 0.4, {"startDeg": 60}), ("zB", 0.4, 0.46), ("lifeBV", 0.46, 0.52)],
 "box": [("zLow", 0.55, 0.62), ("zB", 0.62, 0.68, {"startDeg": -25}), ("xA", 0.68, 0.72, {"startDeg": 95})],
 "cross": [("xLow", 0.74, 0.74), ("xC", 0.74, 0.74, {"startDeg": 100})],
 "money": [("barsMoney", 1, 1, {}, NT), ("zA", 0.6, 0.6, {"startDeg": 30}), ("xB", 0.6, 0.6, {"startDeg": 100})],
 "payers": [("barsPayers", 1, 1, {}, NT), ("xUp", 0.78, 0.8, {"startDeg": 60}), ("zDeep", 0.8, 0.85, {"startDeg": -20})],
 "hidden": [("zHigh", 0.6, 0.6, {"startDeg": -25}), ("xHigh", 0.62, 0.65, {"startDeg": 55}), ("zB", 0.65, 0.7, {"startDeg": 30})],
 "final": [("barsFinal", 1, 1, {}, NT), ("zWide", 1, 1, {"startDeg": 10}), ("xA", 1, 1)],
 "demolish": [("xUp", 0.8, 0.85, {"startDeg": 85}), ("zA", 0.84, 0.88, {"startDeg": -25})],
 "collapse": [("xPanel", 1, 1, S("panel", "bolts"), NT), ("tunPanel", 1, 1, S("panel", "bolts"), NT), ("xLow", 1, 1, S("panel", "bolts", startDeg=80), NT)],
 "cut": [("zA", 1, 1, {"startDeg": 0}), ("xLow", 1, 1, {"startDeg": 100}), ("zDeep", 1, 1, {"startDeg": 20})],
 "done": [("xHigh", 0.97, 1, {"startDeg": 70}), ("zHigh", 1, 1, {"startDeg": 20}), ("xB", 1, 1, {"startDeg": 65})],
 "interest": [("barsInterest", 1, 1, {}, NT), ("xC", 1, 1, {"startDeg": 75}), ("xUp", 1, 1)],
 "lessons": [("zWide", 0.3, 1, {"startDeg": 35}), ("xHigh", 1, 1, {"startDeg": 100})],
 "outro": [("zWide", 1, 1, {"startDeg": -25}), ("barsFinal", 1, 1, {"startDeg": -20}, NT)],
}
SKY = {"collapse": "night"}
