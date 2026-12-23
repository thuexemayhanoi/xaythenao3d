# XTN29 Icon of the Seas (nhận từ nhóm nước, đợt 2): góc máy theo dòng "// Hình:" của script.md.
# Ụ khô dọc trục x ở gốc (|x| ≤ 210, |z| ≤ 56, cửa ụ phía +x), mặt biển y = 0,3 quanh xưởng; đất xưởng là các dải đất phẳng.
from c1_apply import bars_view, hall_views
H = 40
LV = 0.3                     # mặt biển
GY = 1.1                     # mặt đất xưởng
TOPY = 0.6 + 22 + 12 * 3.2   # đỉnh boong trên cùng của tàu trong ụ
BP = [0, GY, -250]           # biểu đồ đứng trên bãi phía nam, nền sau là biển và hàng tàu
def bars(i, items):
    return {"id": i, "type": "bars", "pos": BP, "height": H, "items": items}
LINER = [300, LV, -660]
PROPS = [
 {"id": "sea", "type": "tower_sea", "size": 9000, "level": LV, "color": 2071739,
  "lands": [{"x": -100, "z": 330, "w": 1400, "d": 548, "h": 1.2, "color": 10329501},
            {"x": -300, "z": -178, "w": 1000, "d": 244, "h": 1.2, "color": 10329501},
            {"x": -506, "z": 0, "w": 588, "d": 112, "h": 1.2, "color": 10329501}]},
 {"id": "shed1", "type": "tower_block", "pos": [-130, GY + 27, 190], "size": [260, 54, 110], "color": 14277090},
 {"id": "shed2", "type": "tower_block", "pos": [170, GY + 20, 160], "size": [170, 40, 90], "color": 13424095},
 {"id": "shedStripe", "type": "tower_block", "pos": [-130, GY + 48, 245.5], "size": [262, 6, 1], "color": 2010066},
 {"id": "liner", "type": "tower_liner", "pos": LINER},
 {"id": "linerSmoke", "type": "tower_liner", "pos": LINER, "smoke": True},
 {"id": "linerOut", "type": "tower_liner", "pos": LINER, "path": [[260, -380], [700, -760]], "move": [0, 1], "tugs": 2},
 {"id": "rec1", "type": "tower_liner", "pos": [0, LV, -900], "color": 2370900, "deckColor": 15265520},
 {"id": "rec2", "type": "tower_liner", "pos": [0, LV, -990], "color": 2370900, "deckColor": 15265520},
 {"id": "rec3", "type": "tower_liner", "pos": [0, LV, -1080], "color": 2370900, "deckColor": 15265520},
 {"id": "recSmall", "type": "tower_liner", "pos": [-20, LV, -1170], "length": 340, "decks": 11, "color": 7105644, "deckColor": 13421772, "ghost": 0.5},
 {"id": "modA", "type": "tower_liner", "kind": "module", "length": 120, "pos": [0, LV, 0], "path": [[1300, -760], [1170, -690]], "tugs": 1, "moduleColor": 16747050},
 {"id": "modB", "type": "tower_liner", "kind": "module", "length": 110, "pos": [0, LV, 0], "path": [[1330, -650], [1200, -580]], "tugs": 1, "moduleColor": 12895428},
 {"id": "nextHull", "type": "tower_liner", "pos": [430, LV, -170], "decks": 5, "color": 10726325},
 {"id": "quay", "type": "tower_block", "pos": [300, LV + 0.9, -745], "size": [620, 3, 120], "color": 12107442},
 {"id": "port", "type": "tower_hall", "pos": [300, LV + 2.5, -760], "people": 60, "counters": 3},
 {"id": "coin", "type": "tower_block", "shape": "disc", "pos": [-11.4, 0.66, 0], "size": [0.7, 0.08, 0.7], "color": 13936170},
 {"id": "promenade", "type": "tower_hall", "pos": [-600, GY + 0.2, 470], "people": 70, "counters": 0},
 {"id": "lifeDeck", "type": "site_life", "era": "modern", "workers": 14, "spread": 12, "stacks": 2, "vehicles": [], "pos": [20, TOPY, 0]},
 {"id": "lifeYard", "type": "site_life", "era": "modern", "workers": 40, "spread": 40, "stacks": 3, "vehicles": [], "pos": [-40, GY, 95]},
 bars("barsMoney", [{"value": 2, "text": "2 tỷ USD", "label": "giá đóng Icon (báo chí ước tính)"},
                    {"value": 17.9, "text": "17,9 tỷ USD", "label": "doanh thu cả tập đoàn năm 2025"}]),
 bars("barsPrice", [{"value": 1.86, "text": "1,86 tỷ EUR", "label": "Icon of the Seas (ước tính)"}, {"value": 2.12, "text": "2,12 tỷ EUR", "label": "Star of the Seas (ước tính)"},
                    {"value": 2.33, "text": "2,33 tỷ EUR", "label": "Legend of the Seas (ước tính)"}]),
 bars("barsRevenue", [{"value": 1.9, "text": "1,9 triệu USD", "label": "doanh thu mỗi ngày, ước tính 1"}, {"value": 2.7, "text": "2,7 triệu USD", "label": "doanh thu mỗi ngày, ước tính 2"}]),
 bars("barsPayback", [{"value": 2.9, "text": "2,9 năm", "label": "chỉ tính doanh thu, chưa trừ chi phí"}, {"value": 5.5, "text": "5–6 năm", "label": "mục tiêu hoàn vốn (nhà phân tích)"}]),
]
for i, (x, z) in enumerate([(10, -15), (10, -5), (10, 5), (10, 15), (-4, -10), (-4, 10)]):
    PROPS.append({"id": f"eng{i}", "type": "tower_block", "pos": [x, 5.6, z], "size": [9, 6, 6], "color": 16756768})
PROPS.append({"id": "lngTank", "type": "tower_block", "shape": "tank", "pos": [-20, 14, 0], "size": [30, 12, 12], "color": 15132390})
PROPS.append({"id": "lngPipe", "type": "tower_block", "pos": [-5, 10, 0], "size": [26, 1.2, 1.2], "color": 3108266})
ENG = [f"eng{i}" for i in range(6)] + ["lngTank", "lngPipe"]
SEAONLY = ["liner", "linerSmoke", "linerOut", "rec1", "rec2", "rec3", "recSmall", "modA", "modB", "nextHull", "quay", "port"]
DEFAULT_HIDE = SEAONLY + ENG + ["coin", "promenade", "lifeDeck", "lifeYard"]
REC = ["rec1", "rec2", "rec3", "recSmall"]
def cutx(off, center, radius, height, deg, sweep=8, fov=40):
    return {"preset": "sectionCut", "axis": "x", "cutFrom": off, "cutTo": off, "center": center, "radius": radius, "height": height, "startDeg": deg, "sweep": sweep, "fov": fov}
VIEWS = {
 "linerLow": {"preset": "dolly", "from": [60, 7, -575], "to": [430, 30, -560], "target": [300, 22, -660], "targetEnd": [420, 30, -660]},
 "linerHigh": {"preset": "orbit", "center": [300, 25, -660], "radius": 520, "height": 300, "startDeg": 150, "sweep": 22},
 "linerFunnel": {"preset": "zoomDetail", "target": "linerSmoke:1", "dir": [0.5, 0.45, 1], "fromDist": 150, "toDist": 85},
 "linerSea": {"preset": "orbit", "center": [300, 20, -660], "radius": 700, "height": 120, "startDeg": 210, "sweep": 18},
 "linerAway": {"preset": "dolly", "from": [520, 25, -540], "to": [980, 220, -300], "target": [300, 25, -660]},
 "linerStern": {"preset": "zoomDetail", "target": [120, 30, -660], "dir": [-1, 0.35, 0.5], "fromDist": 260, "toDist": 170},
 "towOut": {"preset": "orbit", "center": [480, 20, -560], "radius": 600, "height": 260, "startDeg": 120, "sweep": 20},
 "recPass": {"preset": "dolly", "from": [-330, 95, -700], "to": [260, 95, -700], "target": [-60, 10, -1030], "targetEnd": [80, 10, -1030]},
 "recTop": {"preset": "orbit", "center": [0, 0, -1035], "radius": 60, "height": 760, "startDeg": 0, "sweep": 15},
 "recEnd": {"preset": "orbit", "center": [0, 20, -1035], "radius": 520, "height": 90, "startDeg": 80, "sweep": 20},
 "engTop": {"preset": "orbit", "center": [1250, 0, -670], "radius": 260, "height": 75, "startDeg": 140, "sweep": 15, "lookUp": 25},
 "engSide": {"preset": "zoomDetail", "target": [1265, 10, -615], "dir": [-0.7, 0.3, 1], "fromDist": 150, "toDist": 95},
 "engTug": {"preset": "zoomDetail", "target": [1195, 8, -705], "dir": [0.3, 0.3, 1], "fromDist": 150, "toDist": 105},
 "yardWide": {"preset": "orbit", "center": [0, 0, 80], "radius": 820, "height": 380, "startDeg": 200, "sweep": 20},
 "yardLow": {"preset": "dolly", "from": [430, 9, 420], "to": [300, 9, 320], "target": [0, 40, 60]},
 "coinClose": {"preset": "zoomDetail", "target": "coin:0", "dir": [1, 0.15, 0.3], "fromDist": 20, "toDist": 10, "fovFrom": 50, "fovTo": 45},
 "deckCrew": {"preset": "zoomDetail", "target": "lifeDeck:0", "dir": [1, 0.55, 0.6], "fromDist": 42, "toDist": 24},
 "crowd": {"preset": "zoomDetail", "target": "lifeYard:0", "dir": [0.3, 0.45, 1], "fromDist": 55, "toDist": 32},
 "crowdHigh": {"preset": "orbit", "center": [-40, 20, 60], "radius": 170, "height": 120, "startDeg": 30, "sweep": 18},
 "engines": cutx(18, [18, 10, 0], 75, 8, 85),
 "enginesWide": cutx(18, [18, 25, 0], 150, 40, 70, 12),
 "nextYard": {"preset": "orbit", "center": [250, 10, -80], "radius": 520, "height": 200, "startDeg": 120, "sweep": 22},
 "portView": {"preset": "orbit", "center": [300, 20, -700], "radius": 300, "height": 70, "startDeg": 200, "sweep": 18},
}
VIEWS.update(hall_views("promenade"))
VIEWS.update({k.replace("promenade", "port"): {**v, "center": v["center"].replace("promenade", "port")} if "center" in v else {**v, "target": v["target"].replace("promenade", "port")}
              for k, v in hall_views("promenade").items()})
BDEG = {"barsMoney": -15, "barsPrice": 20, "barsRevenue": -35, "barsPayback": 30}
for b, d in BDEG.items():
    VIEWS[b] = bars_view(b, H, d)
S = lambda *ids: {"show": list(ids)}
MAP = {
 "hook": [("linerLow", 1, 1, S("liner")), ("linerHigh", 1, 1, S("liner")), ("hero", 0.3, 0.3, {"startDeg": 40})],
 "records": [("recPass", 1, 1, S(*REC)), ("recTop", 1, 1, S(*REC)), ("recEnd", 1, 1, S(*REC))],
 "plan": [("cutX", 0.9, 0.9), ("top", 1, 1), ("cut", 0.9, 0.9)],
 "yard": [("yardWide", 0, 0), ("yardLow", 0, 0.02)],
 "blocks": [("blockLift", 0.15, 0.25), ("gantry", 0.25, 0.35), ("frontier", 0.38, 0.45)],
 "engine": [("engTop", 1, 1, S("modA", "modB")), ("engSide", 1, 1, S("modA", "modB")), ("engTug", 1, 1, S("modA", "modB"))],
 "keel": [("aerial", 0, 0.02), ("dockFloor", 0.01, 0.02), ("coinClose", 0.01, 0.01, S("coin"))],
 "hull": [("gantry", 0.3, 0.33, {"dir": [0.5, 0.8, -0.6]}), ("cut", 0.35, 0.5), ("hero", 0.48, 0.5, {"startDeg": 300})],
 "crane": [("blockLift", 0.55, 0.6), ("frontier", 0.6, 0.65)],
 "decks": [("hero", 0.5, 0.75), ("dockWall", 0.75, 0.75), ("cutX", 0.75, 0.75)],
 "cut": [("cutLow", 0.9, 0.9), ("enginesWide", 0.9, 0.9)],
 "float": [("low", 0.9, 0.95), ("aerial", 0.95, 1), ("wide", 1, 1)],
 "money": [("barsMoney", 1, 1), ("crowdHigh", 0.8, 0.8, S("lifeYard"))],
 "price": [("barsPrice", 1, 1, S(*REC)), ("recEnd", 1, 1, {"show": REC, "startDeg": 260})],
 "revenue": [("promenadeView", 1, 1, S("promenade")), ("barsRevenue", 1, 1), ("promenadeCounters", 1, 1, S("promenade"))],
 "payback": [("barsPayback", 1, 1), ("linerSea", 1, 1, S("liner")), ("deckTop", 1, 1)],
 "fitout": [("deckCrew", 0.85, 0.9, S("lifeDeck")), ("pools", 0.88, 0.9, {"show": ["lifeDeck"], "dir": [0.6, 1, -0.4]})],
 "power": [("engines", 0.9, 0.9, S(*ENG)), ("enginesWide", 0.9, 0.9, {"show": ENG, "startDeg": 100})],
 "env": [("linerSea", 1, 1, {"show": ["linerSmoke"], "startDeg": 120}), ("linerFunnel", 1, 1, S("linerSmoke"))],
 "delivery": [("towOut", 1, 1, S("linerOut")), ("portView", 1, 1, S("liner", "quay", "port"))],
 "people": [("crowd", 0.6, 0.7, S("lifeYard")), ("crowdHigh", 0.62, 0.7, {"show": ["lifeYard"], "startDeg": 250})],
 "next": [("nextYard", 0.04, 0.04, S("nextHull")), ("aerial", 0.05, 0.05, S("nextHull"))],
 "outro": [("linerAway", 1, 1, S("liner")), ("linerStern", 1, 1, S("liner")), ("linerHigh", 1, 1, {"show": ["liner"], "startDeg": 300})],
}
SKY = {"plan": "night", "outro": "golden"}
