from c1_apply import bars_view
R = {"show": ["ruins"]}
DEFAULT_HIDE = ["ruins"]
PROPS = [{"id": "ruins", "type": "tower_ruins", "floor": 5, "count": 170, "spread": 110},
         {"id": "boat", "type": "ship", "kind": "junk", "length": 26, "level": -0.8, "path": [[-320, -220], [120, -200]], "move": {"by": "time", "range": [0, 40]}},
         {"id": "barsHeight", "type": "bars", "pos": [-160, 0, -40], "rotY": 0, "height": 60, "items": [{"value": 100, "text": "100 m"}, {"value": 103, "text": "≈103 m", "label": "mô hình"}, {"value": 122, "text": "122 m"}, {"value": 140, "text": "140 m"}, {"value": 162, "text": "162 m", "ghost": True}]},
         {"id": "barsCompare", "type": "bars", "pos": [160, 0, -40], "height": 60, "items": [{"value": 146, "text": "146 m", "label": "Kim tự tháp Giza"}, {"value": 103, "text": "≈103 m", "label": "Hải đăng Pharos"}]},
         {"id": "barsMoney", "type": "bars", "pos": [0, 0, 120], "rotY": 180, "height": 40, "items": [{"value": 800, "text": "800 talent bạc", "label": "chi phí theo một nguồn cổ", "ghost": True}]}]
VIEWS = {"barsHeight": bars_view("barsHeight", 60, -12), "barsCompare": bars_view("barsCompare", 60, -12), "barsMoney": bars_view("barsMoney", 40, 168),
         "boat": {"preset": "zoomDetail", "target": "boat:0", "dir": [0.4, 0.35, 1], "fromDist": 90, "toDist": 45},
         "shore": {"preset": "orbit", "center": [0, 2, 0], "radius": 95, "height": 6, "startDeg": 30, "sweep": 25, "lookUp": 4, "fov": 48}}
MAP = {
 "hook": [("hero", 1, 1), ("low", 1, 1), ("crown", 1, 1, {"startDeg": 200})],
 "map": [("aerial", 1, 1), ("wide", 1, 1)],
 "why": [("boat", 0, 0), ("aerial", 0, 0, {"startDeg": 60}), ("wide", 0, 0, {"startDeg": 300})],
 "order": [("hero", 1, 1, {"startDeg": 120}), ("topDown", 1, 1), ("profile", 1, 1)],
 "height": [("barsHeight", 0, 1), ("barsHeight", 1, 1, {"startDeg": 20, "radius": 130}), ("riseDolly", 1, 1), ("low", 1, 1, {"startDeg": 100})],
 "compare": [("barsCompare", 0, 1), ("barsCompare", 1, 1, {"startDeg": 20, "radius": 130})],
 "found": [("foundation", 0.03, 0.08), ("hero", 0.08, 0.08, {"startDeg": 160}), ("topDown", 0.08, 0.08)],
 "base": [("frontier", 0.15, 0.5), ("life", 0.2, 0.4), ("lifeTop2", 0.3, 0.5)],
 "lead": [("lifeTop", 0.3, 0.35, {"dir": [0.3, 0.6, 1]}), ("coreClose", 0.35, 0.4)],
 "cut": [("cut", 0.58, 0.58), ("cutZ", 0.58, 0.58), ("cutWide", 0.58, 0.58)],
 "octagon": [("crown", 0.6, 0.84), ("frontier", 0.7, 0.84, {"dir": [-1, 0.45, 0.4]})],
 "money": [("barsMoney", 0, 0.6), ("barsMoney", 1, 1, {"startDeg": 200, "radius": 90}), ("cut", 1, 1, {"startDeg": 120}), ("wide", 1, 1, {"startDeg": 20})],
 "cylinder": [("frontier", 0.86, 0.93, {"dir": [0.5, 0.6, -1]}), ("coreClose", 0.86, 0.93), ("profile", 1, 1, {"startDeg": 60})],
 "top": [("spireUp", 0.93, 1), ("crown", 1, 1, {"startDeg": 120}), ("lifeTop2", 0.95, 0.97)],
 "mirror": [("spireUp", 1, 1, {"startDeg": 250}), ("top", 1, 1)],
 "statue": [("crown", 1, 1, {"startDeg": 30}), ("low", 1, 1, {"startDeg": 200})],
 "balawi": [("midClose", 1, 1, {"startDeg": 150}), ("baseClose", 1, 1), ("street", 1, 1)],
 "quake": [("hero", 1, 1, {"show": ["ruins"], "startDeg": 60}), ("baseClose", 1, 1, {"show": ["ruins"], "startDeg": 200})],
 "qaitbay": [("low", 1, 1, {"show": ["ruins"], "startDeg": 300}), ("aerial", 1, 1, R)],
 "seabed": [("shore", 1, 1, R), ("topDown", 1, 1, {"show": ["ruins"], "startDeg": 200})],
 "blocks": [("shore", 1, 1, {"show": ["ruins"], "startDeg": 150}), ("wide", 1, 1, {"show": ["ruins"], "startDeg": 200}), ("baseClose", 1, 1, {"show": ["ruins"], "startDeg": 90})],
 "outro": [("hero", 1, 1, {"startDeg": 250}), ("wide", 1, 1, {"startDeg": 100}), ("aerial", 1, 1, {"startDeg": 20})],
}
