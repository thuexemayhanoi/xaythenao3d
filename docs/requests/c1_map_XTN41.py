from c1_apply import bars_view
from c1_airport import M41
H = 50
PROPS = [{"id": "village", "type": "village", "style": "viet", "pos": [-150, 0, -560], "houses": 18, "spread": 70, "fields": 8, "people": 10, "seed": 41},
         {"id": "resettle", "type": "village", "style": "modern", "pos": [260, 0, -560], "houses": 24, "spread": 70, "fields": 0, "people": 6, "seed": 42},
         {"id": "barsMoney", "type": "bars", "pos": [-300, 0, -380], "height": H, "items": [{"value": 336630, "text": "336.630 tỷ đồng", "label": "toàn dự án (khái toán)"}, {"value": 109717, "text": "109.717 tỷ đồng", "label": "giai đoạn 1"}]},
         {"id": "barsRevenue", "type": "bars", "pos": [0, 0, -380], "height": H, "items": [{"value": 8, "text": "6–10%", "label": "khai thác ban đầu"}, {"value": 100, "text": "100%", "label": "công suất giai đoạn 1", "ghost": True}]},
         {"id": "barsProgress", "type": "bars", "pos": [300, 0, -380], "height": H, "items": [{"value": 8, "text": "8 gói", "label": "đúng tiến độ", "color": 3844182}, {"value": 4, "text": "4 gói", "label": "chậm", "color": 16742938}]}]
VIEWS = {"barsMoney": bars_view("barsMoney", H, -12), "barsRevenue": bars_view("barsRevenue", H, -12), "barsProgress": bars_view("barsProgress", H, -12),
         "villageView": {"preset": "zoomDetail", "target": "village:0", "dir": [0.6, 0.6, 1], "fromDist": 150, "toDist": 90},
         "resettleTop": {"preset": "zoomDetail", "target": "resettle:0", "dir": [0.2, 1.2, 0.6], "fromDist": 190, "toDist": 130}}
MAP = {k: [(t[0], t[1], t[2], {"startDeg": t[3]}) if len(t) > 3 else tuple(t) for t in v] for k, v in M41.items()}
MAP.update({
 "people": [("villageView", 0, 0), ("life", 0.02, 0.06, {"dir": [1, 0.5, -0.4]})],
 "resettle": [("resettleTop", 0, 0), ("wide", 0.05, 0.05, {"startDeg": 300})],
 "site": [("earth", 0.06, 0.12, {"startDeg": 200}), ("lifeCar", 0.08, 0.12), ("life", 0.07, 0.09, {"dir": [-1, 0.4, 0.3]})],
 "runway": [("runwayCut", 0.3, 0.3), ("lifeTop", 0.2, 0.35)],
 "money": [("barsMoney", 0, 0.6), ("aerial", 1, 1, {"startDeg": 150})],
 "revenue": [("barsRevenue", 0, 0.6), ("towerClose", 1, 1, {"startDeg": 300})],
 "progress": [("barsProgress", 0, 0.6), ("hero", 0.92, 0.92, {"startDeg": 300})],
 "site2": [("aerial", 0.1, 0.12, {"startDeg": 120}), ("earth", 0.12, 0.12, {"startDeg": 40})],
 "runway2": [("runwayLow", 0.3, 0.4), ("lifeTop2", 0.3, 0.35), ("earth", 0.4, 0.4, {"startDeg": 60})],
 "runway3": [("runwayLow", 1, 1), ("airside", 1, 1, {"startDeg": 200}), ("hero", 1, 1, {"startDeg": 200})],
 "roof": [("roofClose", 0.7, 0.85, {"startDeg": 120}), ("frontier", 0.7, 0.85), ("roofClose", 0.78, 0.8, {"startDeg": 30})],
 "outro": [("hero", 1, 1, {"startDeg": 330}), ("aerial", 1, 1, {"startDeg": 330})],
})
