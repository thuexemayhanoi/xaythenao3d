from c1_apply import bars_view
M = {"show": ["lifeM"]}
DEFAULT_HIDE = ["lifeM"]
PROPS = [{"id": "lifeM", "type": "site_life", "era": "modern", "pos": [0, 0, -42], "workers": 14, "spread": 12, "stacks": 2,
          "vehicles": [{"kind": "excavator", "from": [-6, 8], "to": [-6, 8]}, {"kind": "flatbed", "from": [-24, -12], "to": [20, -12], "speed": 3}]},
         {"id": "barsMoney", "type": "bars", "pos": [-70, 0, 70], "rotY": 180, "height": 30, "items": [{"value": 20, "text": "20 triệu USD", "label": "ước tính thấp", "ghost": True}, {"value": 30, "text": "30 triệu USD", "label": "ước tính cao", "ghost": True}]}]
VIEWS = {"barsMoney": bars_view("barsMoney", 30, 168),
         "lifeM": {"preset": "zoomDetail", "target": "lifeM:0", "dir": [0.6, 0.45, -1], "fromDist": 32, "toDist": 14},
         "lifeMCar": {"preset": "zoomDetail", "target": "lifeM:101", "dir": [-1, 0.4, -0.5], "fromDist": 28, "toDist": 12}}
MAP = {
 "hook": [("close", 1, 1, {"startDeg": 0}), ("profile", 1, 1, {"startDeg": 0}), ("low", 1, 1)],
 "map": [("aerial", 1, 1), ("wide", 1, 1), ("top", 1, 1, {"startDeg": 200})],
 "soil": [("foundation", 0, 0), ("foundation2", 0, 0, {"startDeg": 20}), ("pilesClose", 0, 0, {"startDeg": 100})],
 "found": [("foundation", 0.02, 0.05, {"startDeg": 120}), ("lifeTop", 0.03, 0.05), ("life", 0.01, 0.05)],
 "structure": [("cutZ", 1, 1), ("midClose", 1, 1), ("crown", 1, 1, {"startDeg": 100})],
 "phase1": [("frontier", 0.08, 0.25), ("lifeTop", 0.1, 0.2), ("baseClose", 0.15, 0.25)],
 "sink": [("foundation2", 0.25, 0.3, {"startDeg": 350}), ("cut", 0.25, 0.3, {"startDeg": 100}), ("side", 0.25, 0.3, {"startDeg": 270})],
 "pause1": [("baseClose", 0.3, 0.35), ("street", 0.3, 0.35), ("profile", 0.33, 0.35)],
 "phase2": [("frontier", 0.4, 0.55, {"dir": [-1, 0.45, 0.4]}), ("lifeTop2", 0.45, 0.55), ("cutZ", 0.55, 0.55, {"startDeg": 10})],
 "war": [("wide", 0.58, 0.58, {"startDeg": 300}), ("aerial", 0.58, 0.58, {"startDeg": 60}), ("low", 0.58, 0.58, {"startDeg": 120})],
 "bell": [("crown", 0.62, 0.72), ("coreClose", 0.65, 0.72)],
 "lean": [("side", 0.72, 0.8, {"startDeg": 90}), ("close", 0.75, 0.8, {"startDeg": 250}), ("profile", 0.8, 0.8, {"startDeg": 90})],
 "committee": [("lifeM", 0.8, 0.81, M), ("north", 0.8, 0.81, {"startDeg": 300}), ("foundation", 0.8, 0.8, {"startDeg": 80})],
 "money": [("barsMoney", 0, 0.6), ("barsMoney", 1, 1, {"startDeg": 200, "radius": 70}), ("hero", 0.85, 0.85, {"startDeg": 150}), ("baseClose", 0.85, 0.85, {"startDeg": 20})],
 "safety": [("foundation2", 0.81, 0.82, {"startDeg": 10}), ("baseClose", 0.81, 0.82, {"startDeg": 300})],
 "rescue": [("north", 0.82, 0.84), ("lifeMCar", 0.83, 0.85, M), ("north", 0.84, 0.86, {"startDeg": 140})],
 "cut": [("cut", 0.8, 0.8), ("cutZ", 0.8, 0.8, {"startDeg": 340})],
 "cables": [("north", 0.86, 0.88, {"startDeg": 260}), ("hero", 0.87, 0.88, {"startDeg": 330})],
 "drill": [("cutZ", 0.9, 0.94, {"startDeg": 20}), ("foundation", 0.93, 0.96, {"startDeg": 100}), ("lifeM", 0.94, 0.97, {"show": ["lifeM"], "dir": [-0.6, 0.5, -1]})],
 "result": [("side", 0.97, 0.985, {"startDeg": 100}), ("close", 1, 1, {"startDeg": 120})],
 "reopen": [("low", 1, 1, {"startDeg": 180}), ("baseClose", 1, 1, {"startDeg": 150}), ("street", 1, 1, {"startDeg": 60})],
 "lesson": [("foundation", 1, 1, {"startDeg": 70}), ("foundation2", 1, 1, {"startDeg": 340}), ("cut", 1, 1, {"startDeg": 60})],
 "outro": [("hero", 1, 1, {"startDeg": 100}), ("wide", 1, 1, {"startDeg": 220}), ("close", 1, 1, {"startDeg": 300})],
}
