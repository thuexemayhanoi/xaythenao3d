import json
from pathlib import Path
from c1_apply import bars_view
H = 60
PROPS = [{"id": "barsOverrun", "type": "bars", "pos": [0, 0, -330], "height": H, "items": [{"value": 124, "text": "124 triệu CAD", "label": "dự toán"}, {"value": 1500, "text": "~1,5 tỷ CAD", "label": "thực tế"}]},
         {"id": "barsMoney", "type": "bars", "pos": [320, 0, -260], "height": H, "items": [{"value": 990, "text": "990 triệu CAD", "label": "thâm hụt Thế vận hội"}, {"value": 606, "text": "606 triệu CAD", "label": "phần sân vận động"}]},
         {"id": "barsDiffer", "type": "bars", "pos": [-320, 0, -260], "height": H, "items": [{"value": 1.47, "text": "1,47 tỷ", "label": "Canadian Press"}, {"value": 1.5, "text": "~1,5 tỷ", "label": "CBC"}, {"value": 1.7, "text": "1,7 tỷ CAD", "label": "nguồn khác"}]}]
PROPS += [{"id": "beam", "type": "tower_block", "pos": [0, 0, 112], "size": [24, 3, 4], "color": 9078140, "fall": [52, 18], "tilt": 0.5},
          {"id": "tear", "type": "tower_block", "pos": [25, 56.6, 0], "size": [30, 0.3, 15], "color": 3157036}]
DEFAULT_HIDE = ["beam", "tear"]
VIEWS = {k: bars_view(k, H, -12) for k in ("barsOverrun", "barsMoney", "barsDiffer")}
VIEWS.update({"beamView": {"preset": "orbit", "center": [0, 35, 112], "radius": 90, "height": 45, "startDeg": 10, "sweep": 15, "fov": 45},
              "tearView": {"preset": "orbit", "center": [25, 56, 0], "radius": 85, "height": 45, "startDeg": 120, "sweep": 20, "fov": 45}})
MAP = {k: [tuple(x) for x in v] for k, v in json.loads((Path(__file__).parent / "c1_map_XTN55_base.json").read_text(encoding="utf-8")).items()}
MAP.update({
 "hook": [("hero", 1, 1), ("towerTop", 1, 1), ("aerial", 1, 1)],
 "tower1987": [("tower", 0.7, 0.84, {"startDeg": 60}), ("frontier", 0.72, 0.82)],
 "beam": [("beamView", 1, 1, {"show": ["beam"]}), ("ringClose", 1, 1, {"startDeg": 200})],
 "tears": [("tearView", 1, 1, {"show": ["tear"]}), ("topDown", 1, 1, {"show": ["tear"], "startDeg": 200})],
 "design": [("roofClose", 1, 1), ("roofClose", 1, 1, {"startDeg": 250})],
 "tax": [("barsOverrun", 1, 1, {"startDeg": 330, "radius": 150}), ("funi", 1, 1)],
 "promise": [("aerial", 0, 0, {"startDeg": 60}), ("wide", 0, 0, {"startDeg": 300})],
 "overrun": [("barsOverrun", 0, 0.6), ("barsOverrun", 1, 1, {"startDeg": 20, "radius": 130})],
 "money": [("barsMoney", 0, 0.6), ("topDown", 0.65, 0.65), ("profile", 0.65, 0.65, {"startDeg": 90})],
 "differ": [("barsDiffer", 0, 0.6), ("roofClose", 1, 1, {"startDeg": 120})],
})
