from c1_apply import bars_view, hall_views
from c1_airport import M41
H = 50
PROPS = [{"id": "village", "type": "village", "style": "viet", "pos": [-150, 0, -560], "houses": 18, "spread": 70, "fields": 8, "people": 10, "seed": 41},
         {"id": "resettle", "type": "village", "style": "modern", "pos": [260, 0, -560], "houses": 24, "spread": 70, "fields": 0, "people": 6, "seed": 42},
         {"id": "barsMoney", "type": "bars", "pos": [-300, 0, -380], "height": H, "items": [{"value": 336630, "text": "336.630 tỷ đồng", "label": "toàn dự án (khái toán)"}, {"value": 109717, "text": "109.717 tỷ đồng", "label": "giai đoạn 1"}]},
         {"id": "barsRevenue", "type": "bars", "pos": [0, 0, -380], "height": H, "items": [{"value": 8, "text": "6–10%", "label": "khai thác ban đầu"}, {"value": 100, "text": "100%", "label": "công suất giai đoạn 1", "ghost": True}]},
         {"id": "barsProgress", "type": "bars", "pos": [300, 0, -380], "height": H, "items": [{"value": 8, "text": "8 gói", "label": "đúng tiến độ", "color": 3844182}, {"value": 4, "text": "4 gói", "label": "chậm", "color": 16742938}]}]
PROPS += [{"id": "hall", "type": "tower_hall", "pos": [760, 0.4, -620], "roof": "lotus", "people": 45, "counters": 4},
          {"id": "plane", "type": "tower_plane", "from": [-900, 70, -275], "to": [-380, -275], "roll": 160, "length": 26, "livery": 2010066}]
PROPS += [{"id": "roofCrane", "type": "crane", "pos": [-100, 0, -60], "height": 60, "jib": 50, "state": {"slewDeg": 30, "trolley": 0.6, "drop": 0.4}}]
DEFAULT_HIDE = ["hall", "plane", "roofCrane"]
H_ = {"show": ["hall"]}
P_ = {"show": ["plane"]}
VIEWS = {"planeView": {"preset": "zoomDetail", "target": "plane:0", "dir": [-0.35, 0.25, 1], "fromDist": 90, "toDist": 55}}
VIEWS.update(hall_views("hall"))
VIEWS["roofCrane"] = {"preset": "orbit", "center": [-90, 28, -30], "radius": 130, "height": 18, "startDeg": 160, "sweep": 20, "fov": 45}
VIEWS["resettleClose"] = {"preset": "zoomDetail", "target": "resettle:1", "dir": [1, 0.4, 0.8], "fromDist": 60, "toDist": 35}
C_ = {"show": ["roofCrane"]}
VIEWS.update({"barsMoney": bars_view("barsMoney", H, -12), "barsRevenue": bars_view("barsRevenue", H, -12), "barsProgress": bars_view("barsProgress", H, -12),
         "villageView": {"preset": "zoomDetail", "target": "village:0", "dir": [0.6, 0.6, 1], "fromDist": 150, "toDist": 90},
         "resettleTop": {"preset": "zoomDetail", "target": "resettle:0", "dir": [0.2, 1.2, 0.6], "fromDist": 190, "toDist": 130}})
MAP = {k: [(t[0], t[1], t[2], {"startDeg": t[3]}) if len(t) > 3 else tuple(t) for t in v] for k, v in M41.items()}
MAP.update({
 "terminal": [("hallView", 1, 1, H_), ("cutZ", 0.55, 0.55, {"startDeg": 20}), ("landside", 0.65, 0.65, {"startDeg": 220})],
 "ops": [("hallCounters", 1, 1, H_), ("gate", 1, 1, {"startDeg": 100})],
 "phases": [("aerial", 0.5, 0.5, {"startDeg": 60}), ("airside", 1, 1, {"startDeg": 40})],
 "people": [("villageView", 0, 0), ("life", 0.02, 0.06, {"dir": [1, 0.5, -0.4]})],
 "resettle": [("resettleTop", 0, 0), ("resettleClose", 0, 0)],
 "site": [("life", 0.06, 0.08, {"dir": [0.9, 0.45, -0.6]}), ("lifeCar", 0.08, 0.12), ("life", 0.07, 0.09, {"dir": [-1, 0.4, 0.3]})],
 "runway": [("runwayCut", 0.3, 0.3), ("lifeTop", 0.2, 0.35)],
 "money": [("barsMoney", 0, 0.6), ("aerial", 1, 1, {"startDeg": 150})],
 "revenue": [("barsRevenue", 0, 0.6), ("towerClose", 1, 1, {"startDeg": 300})],
 "progress": [("barsProgress", 0, 0.6), ("hero", 0.92, 0.92, {"startDeg": 300})],
 "site2": [("lifeCar", 0.1, 0.12, {"dir": [-0.6, 0.5, 1]}), ("lifeTop2", 0.1, 0.12)],
 "runway2": [("runwayLow", 0.3, 0.4), ("lifeTop2", 0.3, 0.35), ("runwayCut", 0.38, 0.38, {"startDeg": 120})],
 "runway3": [("planeView", 1, 1, P_), ("pier", 1, 1), ("hero", 1, 1, {"startDeg": 200})],
 "roof": [("roofCrane", 0.72, 0.82, C_), ("hero", 0.8, 0.8, {"startDeg": 250}), ("roofCrane", 0.8, 0.85, {"show": ["roofCrane"], "startDeg": 260})],
 "outro": [("hero", 1, 1, {"startDeg": 330}), ("towerClose", 1, 1, {"startDeg": 200})],
})
