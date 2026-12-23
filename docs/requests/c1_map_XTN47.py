# XTN47 Cao tốc Bắc – Nam (nhận từ nhóm đường dài, đợt 2): góc máy theo dòng "// Hình:" của script.md.
# Tuyến dọc trục x từ -800 đến 800 (nền đắp -800..-100, cầu cạn -100..230, nền đắp 230..800), mặt đất y = 0.
# Mặt cắt ngang: cắt x cố định, máy quay đặt ngang mặt đất phía +x nhìn thẳng vào mặt cắt (tường địa tầng strataWall
# của builder hiện sau mặt cắt), nên dưới đất không lộ trời.
from c1_apply import bars_view
H = 30
LIFE = ["lifeF", "lifeD", "lifeY"]
def bars(i, x, items):
    return {"id": i, "type": "bars", "pos": [x, 0, 20], "height": H, "items": items}
PROPS = [
 bars("barsPhases", -600, [{"value": 1078, "text": "1.078 km", "label": "đã khai thác, tháng 1/2024"}, {"value": 1914, "text": "1.914 km", "label": "đã khai thác (gồm khai thác tạm)"},
                           {"value": 2063, "text": "2.063 km", "label": "quy hoạch toàn tuyến", "ghost": True}]),
 bars("barsMoney", -250, [{"value": 146990, "text": "146.990 tỷ đồng", "label": "vốn đầu tư công, 12 dự án 2021–2025"},
                          {"value": 154527, "text": "154.527 tỷ đồng", "label": "phương án PPP đề xuất 2021 (không chọn)", "ghost": True}]),
 bars("barsBot", 120, [{"value": 154527, "text": "154.527 tỷ đồng", "label": "tổng vốn phương án PPP 2021"}, {"value": 73495, "text": "73.495 tỷ đồng", "label": "trong đó vốn Nhà nước"}]),
 bars("barsVacuum", 330, [{"value": 9, "text": "8–10 tháng", "label": "gia tải thông thường"}, {"value": 3, "text": "3 tháng", "label": "hút chân không (tắt lún)"}]),
 bars("barsSpeed", -380, [{"value": 120, "text": "120 km/h", "label": "tốc độ thiết kế tối đa"}, {"value": 90, "text": "90 km/h", "label": "tốc độ khai thác, đoạn 4 làn"}]),
 bars("barsCamlo", 600, [{"value": 6463, "text": "hơn 6.463 tỷ đồng", "label": "tổng mức Cam Lộ – La Sơn"},
                         {"value": 1164.5, "text": "1.164,5 tỷ đồng", "label": "đắt thêm nếu dùng trụ xi măng đất + sàn giảm tải"}]),
 bars("barsWiden", 700, [{"value": 146990, "text": "146.990 tỷ đồng", "label": "12 dự án 4 làn, 729 km"}, {"value": 152135, "text": "152.135 tỷ đồng", "label": "mở rộng 1.144 km lên 6 làn (kế hoạch)", "ghost": True}]),
 {"id": "membrane", "type": "tower_block", "pos": [360, 0.25, 0], "size": [120, 0.2, 24], "color": 3034426},
 {"id": "vacPipe", "type": "tower_block", "pos": [360, 0.55, 10.5], "size": [112, 0.5, 0.5], "color": 2245802},
 {"id": "vacHose", "type": "tower_block", "pos": [360, 0.55, 14], "size": [0.5, 0.5, 7], "color": 2245802},
 {"id": "pump", "type": "tower_block", "pos": [360, 1.3, 18.5], "size": [4, 2.6, 2.4], "color": 2010066},
 {"id": "newEmb", "type": "tower_block", "pos": [-420, 1.4, 13.5], "size": [640, 2.8, 9], "color": 11831898},
 {"id": "newLaneA", "type": "tower_block", "pos": [-450, 3.75, 10.4], "size": [700, 0.5, 4], "color": 3844182},
 {"id": "newLaneB", "type": "tower_block", "pos": [-450, 3.75, -10.4], "size": [700, 0.5, 4], "color": 3844182},
]
CEM = []
for r, x in enumerate([517, 511, 505]):
    for k in range(9):
        i = f"cem{r}_{k}"; CEM.append(i)
        PROPS.append({"id": i, "type": "tower_block", "shape": "disc", "pos": [x, -7, -9.6 + k * 2.4], "size": [1.2, 14, 1.2], "color": 11119017})
VAC = ["membrane", "vacPipe", "vacHose", "pump"]
LANES = ["newLaneA", "newLaneB"]
DEFAULT_HIDE = LIFE + VAC + CEM + LANES + ["newEmb"]
def sec(x, center, radius, height, deg, sweep=6, fov=42):
    return {"preset": "sectionCut", "axis": "x", "cutFrom": x, "cutTo": x, "center": center, "radius": radius, "height": height, "startDeg": deg, "sweep": sweep, "fov": fov}
VIEWS = {
 "secA": sec(-450, [-450, -3.5, 0], 38, 0.4, 90),
 "secB": sec(-300, [-300, -5, 0], 62, -1, 72, 8),
 "secTop": sec(-450, [-450, -1, 0], 42, 7, 96, 6),
 "secDeep": sec(-450, [-450, -12, 0], 75, -1, 84, 6, 48),
 "secTrack": sec(-450, [-450, 2.2, 0], 26, 0.6, 90, 6, 40),
 "secCement": sec(520, [520, -6, 0], 40, 0.5, 92, 6, 46),
 "secCement2": sec(520, [520, -5, 0], 55, 6, 60, 10, 44),
 "secC": sec(-600, [-600, -4, 0], 45, 1, 105, 6, 42),
 "secE": sec(-200, [-200, -6, 6], 70, 2, 70, 8, 45),
 "secF": sec(-700, [-700, -2, 0], 30, 2.5, 95, 6, 50),
 "vacView": {"preset": "zoomDetail", "target": [360, 0, 8], "dir": [0.5, 0.6, 1], "fromDist": 75, "toDist": 42},
}
for b, d in {"barsPhases": -15, "barsMoney": 15, "barsBot": -25, "barsVacuum": 20, "barsSpeed": -10, "barsCamlo": 25, "barsWiden": -20}.items():
    VIEWS[b] = bars_view(b, H, d)
S = lambda *ids, **k: {"show": list(ids), **k}
NT = ["traffic"]
MAP = {
 "hook": [("along", 1, 1), ("flyHigh", 1, 1), ("hero", 1, 1)],
 "overview": [("fly", 1, 1), ("up@via", 1, 1), ("aerial", 1, 1, {"startDeg": 200})],
 "phases": [("barsPhases", 1, 1), ("aerial", 0.3, 0.5), ("frontier", 0.5, 0.75, S("lifeD")), ("wide", 0.75, 1)],
 "survey": [("flyHigh", 0.03, 0.05), ("far@emb", 0.04, 0.06), ("frontierLow", 0.05, 0.07, S("lifeD"))],
 "weak": [("secA", 0.45, 0.45), ("frontier", 0.3, 0.4, S("lifeD")), ("secB", 0.5, 0.5)],
 "soil": [("cutZ", 0.05, 0.08), ("frontierTop", 0.08, 0.11, S("lifeD")), ("secTop", 0.1, 0.12)],
 "cut": [("secDeep", 0.5, 0.5), ("secC", 0.26, 0.3)],
 "wait": [("secE", 0.26, 0.34), ("frontierTop", 0.34, 0.42), ("secF", 0.42, 0.48), ("near@emb", 0.48, 0.5)],
 "vacuum": [("vacView", 0.12, 0.14, S(*VAC)), ("barsVacuum", 1, 1, {}, NT)],
 "cement": [("secCement", 0.12, 0.12, S(*CEM)), ("secCement2", 0.12, 0.12, S(*CEM))],
 "piers": [("near@via", 0.2, 0.3), ("cutZ", 0.25, 0.35, {"startDeg": 25})],
 "embank": [("secTop", 0.36, 0.42, {"startDeg": 84}), ("along", 0.4, 0.5)],
 "hill": [("near@ramp", 0.3, 0.4), ("low", 0.4, 0.45), ("chase", 0.45, 0.5)],
 "money": [("barsMoney", 1, 1, {}, NT), ("far@emb2", 1, 1), ("top", 1, 1)],
 "bot": [("low", 1, 1), ("barsBot", 1, 1, {}, NT), ("foot@via", 1, 1)],
 "girders": [("pass@ramp", 0.42, 0.52), ("frontierLow", 0.52, 0.62, S("lifeD")), ("frontierTop", 0.62, 0.68)],
 "track": [("frontierLow", 0.66, 0.76, S("lifeD")), ("secTrack", 0.8, 0.8)],
 "systems": [("top@emb", 0.88, 0.92), ("pass@emb2", 0.92, 0.96)],
 "speed": [("barsSpeed", 1, 1), ("pass@via", 1, 1)],
 "camlo": [("pass@emb", 1, 1, S("newEmb", "lifeF")), ("near@emb", 1, 1, S("newEmb", "lifeF"))],
 "camlo-delay": [("barsCamlo", 1, 1, {}, NT), ("far@emb", 1, 1, S("newEmb"))],
 "widen": [("secTrack", 1, 1, S(*LANES), NT), ("barsWiden", 1, 1, {}, NT), ("over@emb", 1, 1, S(*LANES))],
 "open": [("near@emb", 1, 1), ("chase", 1, 1), ("wide", 1, 1, {"startDeg": 60})],
 "outro": [("far@via", 1, 1), ("aerial", 1, 1, {"startDeg": 120})],
}
