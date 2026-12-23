from c1_apply import bars_view
from c1_airport import M49
H = 50
B = lambda i, x, items: {"id": i, "type": "bars", "pos": [x, 0, -150], "height": H, "items": items}
PROPS = [B("barsMoney", -320, [{"value": 2, "text": "2 tỷ €", "label": "dự toán đầu"}, {"value": 6, "text": "~6 tỷ €", "label": "chi phí xây"}, {"value": 7, "text": "~7 tỷ €", "label": "có lãi vay"}]),
         B("barsBase", -160, [{"value": 2, "text": "2 tỷ €"}, {"value": 2.83, "text": "2,83 tỷ €"}, {"value": 7.3, "text": "7,3 tỷ €", "label": "dự báo", "ghost": True}]),
         B("barsForecast", 0, [{"value": 4, "text": "2012", "label": "ước tính", "ghost": True}, {"value": 5.4, "text": "2014", "label": "ước tính", "ghost": True}, {"value": 7.3, "text": "2018", "label": "ước tính", "ghost": True}]),
         B("barsWho", 160, [{"value": 37, "text": "37%", "label": "Berlin"}, {"value": 37, "text": "37%", "label": "Brandenburg"}, {"value": 26, "text": "26%", "label": "Liên bang"}]),
         B("barsDebt", 320, [{"value": 4100, "text": "nợ 4,1 tỷ €"}, {"value": 416, "text": "doanh thu 2019: 416 triệu €"}])]
VIEWS = {p["id"]: bars_view(p["id"], H, -12) for p in PROPS}
MAP = {
 "hook": [("landside", 1, 1), ("aerial", 1, 1, {"startDeg": 20}), ("hero", 1, 1)],
 "plan": [("wide", 1, 1), ("aerial", 0.3, 0.3, {"startDeg": 250})],
 "site": [("earth", 0.05, 0.12), ("life", 0.04, 0.1)],
 "runway": [("runwayLow", 0.25, 0.4), ("lifeTop", 0.2, 0.35), ("runwayCut", 0.3, 0.3)],
 "terminal": [("frontier", 0.45, 0.6), ("lifeTop2", 0.5, 0.6), ("landside", 0.65, 0.65, {"startDeg": 220})],
 "structure": [("cutZ", 0.5, 0.55), ("gate", 0.6, 0.6, {"startDeg": 60})],
 "roof": [("frontier", 0.72, 0.85, {"dir": [-1, 0.6, 0.4]}), ("hero", 0.85, 0.85, {"startDeg": 120})],
 "smoke": [("cut", 1, 1), ("cutZ", 1, 1, {"startDeg": 20})],
 "design": [("hero", 1, 1, {"startDeg": 30}), ("top", 1, 1)],
 "cancel": [("gate", 1, 1), ("landside", 1, 1, {"startDeg": 300})],
 "cut": [("cutZ", 0.9, 0.9, {"startDeg": 340}), ("cut", 0.9, 0.9, {"startDeg": 110})],
 "cables": [("lifeCar", 0.9, 0.9), ("towerClose", 0.9, 0.9, {"startDeg": 40})],
 "defects": [("life", 0.9, 0.9), ("lifeCar", 0.9, 0.9, {"dir": [1, 0.5, 0.4]})],
 "people": [("airside", 1, 1, {"startDeg": 150}), ("towerClose", 0.95, 0.95, {"startDeg": 250})],
 "money": [("barsMoney", 0, 0.6), ("wide", 1, 1, {"startDeg": 200})],
 "money-base": [("barsBase", 0, 0.6, {"startDeg": 30}), ("hero", 1, 1, {"startDeg": 260})],
 "money-forecast": [("barsForecast", 0, 0.6, {"startDeg": 340}), ("landside", 1, 1, {"startDeg": 60})],
 "money-flaws": [("airside", 1, 1, {"startDeg": 60}), ("cutZ", 1, 1, {"startDeg": 350}), ("towerClose", 1, 1)],
 "money-who": [("barsWho", 0, 0.6, {"startDeg": 20}), ("aerial", 1, 1, {"startDeg": 300}), ("gate", 1, 1, {"startDeg": 250})],
 "money-debt": [("barsDebt", 0, 0.6, {"startDeg": 350}), ("low", 1, 1, {"startDeg": 120}), ("towerClose", 1, 1, {"startDeg": 120})],
 "opening": [("runwayLow", 1, 1), ("airside", 1, 1, {"startDeg": 200}), ("pier", 1, 1)],
 "after": [("aerial", 1, 1, {"startDeg": 150}), ("low", 1, 1)],
 "lesson1": [("hero", 1, 1, {"startDeg": 330}), ("cutZ", 1, 1, {"startDeg": 10})],
 "lesson2": [("earth", 1, 1, {"startDeg": 100}), ("hero", 1, 1, {"startDeg": 200})],
 "outro": [("barsMoney", 1, 1, {"startDeg": 20, "radius": 110}), ("aerial", 1, 1, {"startDeg": 110})],
}
