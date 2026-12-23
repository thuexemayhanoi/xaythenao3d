# XTN24 Kansai (nhận từ nhóm nước, đợt 2): góc máy theo dòng "// Hình:" của script.md.
# Đảo 1: IL=600, IW=187,5 (đơn vị cảnh), mặt đảo sau lún y≈8, đáy biển y=-36, sét tới y≈-76.
from c1_apply import bars_view, hall_views
H = 40
Y = 8.0
BP = [-470, Y, 20]          # mọi biểu đồ đứng cùng chỗ trên đảo 1, chỉ hiện trong cảnh của nó
def bars(i, items):
    return {"id": i, "type": "bars", "pos": BP, "height": H, "items": items}
PROPS = [
 bars("barsPlan", [{"value": 7.5, "text": "7,5 m", "label": "dự báo kỹ thuật, mức thấp"}, {"value": 8, "text": "8 m", "label": "kế hoạch dự án"},
                   {"value": 11.5, "text": "11,5 m", "label": "dự báo kỹ thuật, mức cao"}]),
 bars("barsSettle", [{"value": 8, "text": "8 m", "label": "lún theo kế hoạch"}, {"value": 9.82, "text": "9,82 m", "label": "lún đến khi khai thác 1994"},
                     {"value": 11.9, "text": "11,9 m", "label": "lún đến tháng 12/2001"}]),
 bars("barsMoney", [{"value": 14, "text": "14 tỷ USD", "label": "ước tính thấp (báo năm 1993)"}, {"value": 20, "text": "20 tỷ USD", "label": "ước tính cao (đến 2008, gồm đảo 2)"}]),
 bars("barsCost", [{"value": 150, "text": "hơn 150 triệu USD", "label": "nâng và gia cố đê kè"}, {"value": 500, "text": "~500 triệu USD", "label": "ngân sách chống thiên tai sau bão Jebi"}]),
 bars("barsIsland", [{"value": 13.7, "text": "13,7 m", "label": "đảo 1 lún (khai thác 1994)"}, {"value": 17.7, "text": "17,7 m", "label": "đảo 2 lún (khai thác 2007)"}]),
 bars("barsPax", [{"value": 34.1, "text": "34,1 triệu", "label": "tổng hành khách năm 2025"}, {"value": 27.5, "text": "27,5 triệu", "label": "trong đó khách quốc tế"}]),
 bars("barsLatest", [{"value": 13.11, "text": "13,11 m", "label": "số Itami trích (năm tài khóa 2024)"}, {"value": 13.66, "text": "13,66 m", "label": "lần công bố trước"},
                     {"value": 13.72, "text": "13,72 m", "label": "tháng 12/2025"}]),
 {"id": "hall", "type": "tower_hall", "pos": [-350, Y + 0.4, 30], "people": 50, "counters": 4},
 {"id": "jack", "type": "tower_block", "pos": [-355, Y + 0.85, 28], "size": [2.4, 0.9, 2.4], "color": 16742938},
 {"id": "jackShim", "type": "tower_block", "pos": [-355, Y + 1.4, 28], "size": [2.8, 0.2, 2.8], "color": 9474192},
 {"id": "plane", "type": "tower_plane", "from": [-1000, 70, -84.4], "to": [-380, -84.4], "roll": 160, "length": 26, "ground": Y + 0.3, "livery": 2010066},
 {"id": "isl2wall", "type": "tower_block", "pos": [60, -0.5, -482], "size": [1270, 15, 430], "color": 7301730},
 {"id": "isl2", "type": "tower_block", "pos": [60, 0, -482], "size": [1250, 16, 410], "color": 11122302},
 {"id": "isl2run", "type": "tower_block", "pos": [60, Y + 0.2, -560], "size": [1200, 0.4, 18], "color": 4014665},
 {"id": "flood", "type": "tower_block", "pos": [-150, Y + 0.5, -110], "size": [900, 0.8, 150], "color": 3108266, "opacity": 0.7},
 {"id": "raiseLayer", "type": "tower_block", "pos": [0, Y + 0.6, -187.5], "size": [1180, 1.2, 16], "color": 10130832},
]
ISL2 = ["isl2", "isl2wall", "isl2run"]
DEFAULT_HIDE = ["hall", "jack", "jackShim", "plane", "flood", "raiseLayer"] + ISL2
SHIPS = ["barge", "barge2", "rig"]
Hh = {"show": ["hall"]}
def cut(center, radius, height, deg, sweep=8, fov=40):
    return {"preset": "sectionCut", "axis": "x", "cutFrom": 0, "cutTo": 0, "center": center, "radius": radius, "height": height, "startDeg": deg, "sweep": sweep, "fov": fov}
VIEWS = {
 "cutFace": cut([0, -30, 0], 380, 14, 86),
 "cutEnd2": {"preset": "sectionCut", "axis": "x", "cutFrom": 300, "cutTo": 300, "center": [300, -30, 0], "radius": 300, "height": 40, "startDeg": 95, "sweep": 8, "fov": 40},
 "cutDrainsWide": cut([0, -55, 0], 260, 30, 72, 10),
 "cutWide": cut([0, -25, 0], 430, 130, 78, 12),
 "cutOblique": cut([0, -20, 0], 330, 220, 60, 15),
 "cutSea": cut([0, -40, -60], 230, 10, 92),
 "cutClay": cut([0, -60, 60], 150, 4, 88, 6),
 "cutDrain": cut([0, -55, -150], 80, 4, 93, 5, 38),
 "cutMat": cut([0, -36, -80], 110, 6, 85, 6),
 "cutDeep": cut([0, -110, 0], 460, -10, 84, 8, 45),
 "cutDeep2": cut([0, -60, -260], 420, 60, 120, 10, 45),
 "seawallHi": {"preset": "zoomDetail", "target": [180, Y, -187.5], "dir": [1, 0.6, -0.7], "fromDist": 170, "toDist": 95},
 "isl2View": {"preset": "orbit", "center": [60, Y, -300], "radius": 700, "height": 260, "startDeg": 250, "sweep": 20},
 "planeView": {"preset": "zoomDetail", "target": "plane:0", "dir": [-0.35, 0.25, 1], "fromDist": 90, "toDist": 55},
 "jackClose": {"preset": "zoomDetail", "target": "jack:0", "dir": [1, 0.5, 0.9], "fromDist": 14, "toDist": 8},
}
VIEWS.update(hall_views("hall"))
BDEG = {"barsPlan": -12, "barsSettle": 35, "barsMoney": -40, "barsCost": 20, "barsIsland": -25, "barsPax": 45, "barsLatest": -60}
for b, d in BDEG.items():
    VIEWS[b] = bars_view(b, H, d, 2.4 + (abs(d) % 7) * 0.1)
MAP = {
 "hook": [("wide", 1, 1, {"startDeg": 150}), ("hero", 1, 1, {"startDeg": 215}), ("cutFace", 1, 1)],
 "map": [("low", 1, 1, {"startDeg": 200}), ("top", 1, 1), ("cornerFar", 1, 1)],
 "seabed": [("cutSea", 0, 0), ("cutOblique", 0, 0), ("cutClay", 0, 0)],
 "plan": [("barsPlan", 1, 1), ("cutOblique", 0.75, 0.82, {}, SHIPS)],
 "sand": [("ship2", 0.02, 0.05), ("cutMat", 0.03, 0.06, {}, SHIPS)],
 "drains": [("cutDrainsWide", 0.03, 0.12, {}, SHIPS), ("cutDrain", 0.12, 0.12, {}, SHIPS), ("ship3", 0.1, 0.12)],
 "seawall": [("wide", 0.08, 0.22, {"startDeg": 100}), ("corner", 0.22, 0.36)],
 "fill": [("ship1", 0.4, 0.5), ("barges", 0.55, 0.65)],
 "cut": [("cutFace", 0.7, 0.7, {"startDeg": 100}, SHIPS), ("cutWide", 0.82, 0.82, {}, SHIPS)],
 "settle": [("cutClay", 0.7, 0.82, {"startDeg": 92}, SHIPS), ("barsSettle", 1, 1)],
 "open": [("planeView", 1, 1, {"show": ["plane"]}), ("bridge", 1, 1)],
 "airport": [("terminal", 0.84, 0.95), ("runway", 0.9, 1)],
 "terminal-jacks": [("hallView", 1, 1, {"show": ["hall", "jack", "jackShim"]}), ("jackClose", 1, 1, {"show": ["hall", "jack", "jackShim"]})],
 "deep-layers": [("cutDeep", 1, 1), ("cutDeep2", 1, 1)],
 "money": [("barsMoney", 1, 1), ("terminal", 1, 1, {"dir": [-0.5, 0.4, 1]}), ("hallCounters", 1, 1, Hh)],
 "money-who": [("tower", 1, 1), ("barsCost", 1, 1), ("seawallHi", 1, 1)],
 "island2": [("isl2View", 1, 1, {"show": ISL2}), ("barsIsland", 1, 1)],
 "jebi": [("seawallHi", 1, 1, {"dir": [-1, 0.35, -0.6]}), ("runway", 1, 1, {"show": ["flood"]})],
 "raise": [("seawallHi", 1, 1, {"show": ["raiseLayer"], "dir": [0.5, 0.9, -1]}), ("barsCost", 1, 1, {"startDeg": -20, "radius": 80, "height": 5})],
 "benefit": [("hallView", 1, 1, {"show": ["hall"], "startDeg": 60}), ("barsPax", 1, 1)],
 "latest": [("barsLatest", 1, 1), ("cutEnd2", 1, 1), ("top", 1, 1, {"startDeg": 40})],
 "forecast": [("seaLevel", 1, 1), ("cutWide", 1, 1, {"startDeg": 100})],
 "final": [("cutOblique", 1, 1), ("hero", 1, 1, {"startDeg": 300})],
 "outro": [("cornerFar", 1, 1), ("wide", 1, 1, {"startDeg": 250})],
}
SKY = {"jebi": "storm", "outro": "golden"}
