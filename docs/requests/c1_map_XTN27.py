from c1_apply import bars_view
DEFAULT_HIDE = ["sway"]
S = {"show": ["sway"]}
PROPS = [{"id": "barsRecord", "type": "bars", "pos": [-300, 0, -300], "height": 100, "items": [{"value": 508, "text": "508 m", "label": "Taipei 101 (2004)"}, {"value": 828, "text": "828 m", "label": "Burj Khalifa (2010)"}]},
         {"id": "barsMoney", "type": "bars", "pos": [300, 0, 300], "rotY": 180, "height": 100, "items": [{"value": 58, "text": "~58 tỷ TWD", "label": "tổng chi phí"}, {"value": 0.132, "text": "132 triệu TWD", "label": "bộ giảm chấn"}]}]
VIEWS = {"barsRecord": bars_view("barsRecord", 100, -12), "barsMoney": bars_view("barsMoney", 100, 168)}
MAP = {
 "hook": [("hero", 1, 1), ("cutTop", 1, 1, {"startDeg": 95}), ("damperWide", 1, 1, {"startDeg": 300})],
 "map": [("aerial", 1, 1), ("profile", 1, 1)],
 "why": [("profile", 1, 1, {"show": ["sway"], "startDeg": 300}), ("midClose", 1, 1, {"startDeg": 300}), ("low", 1, 1)],
 "bamboo": [("riseDolly", 0.3, 0.9), ("facade", 0.5, 0.7), ("midClose", 0.6, 0.8)],
 "piles": [("foundation", 0.03, 0.08), ("pilesClose", 0.04, 0.08), ("life", 0.02, 0.06)],
 "pile-load": [("pilesClose", 0.08, 0.08, {"startDeg": 120}), ("lifeCar", 0.05, 0.1)],
 "core": [("frontier", 0.16, 0.38), ("coreClose", 0.2, 0.35)],
 "supercolumn": [("lifeTop2", 0.3, 0.4), ("frontier", 0.4, 0.5, {"dir": [-1, 0.45, 0.4]}), ("cutZ", 0.5, 0.5)],
 "cut": [("cut", 1, 1), ("topDown", 1, 1)],
 "floors": [("facade", 0.45, 0.6, {"from": None}), ("lifeTop", 0.55, 0.65), ("crown", 0.75, 0.85)],
 "topout": [("spireUp", 0.9, 1), ("crown", 1, 1, {"startDeg": 200})],
 "money": [("barsMoney", 0, 0.5), ("barsMoney", 1, 1, {"startDeg": 200, "radius": 200}), ("baseClose", 1, 1), ("aerial", 1, 1, {"startDeg": 108})],
 "damper": [("damper", 1, 1), ("damper2", 1, 1), ("damperWide", 1, 1)],
 "cables": [("damperUp", 1, 1), ("damper2", 1, 1, {"startDeg": 20})],
 "how": [("damper", 1, 1, {"startDeg": 110}), ("sway", 1, 1, S), ("damperWide", 1, 1, {"startDeg": 200})],
 "hydraulic": [("damperUp", 1, 1, {"startDeg": 130}), ("damperWide", 1, 1, {"startDeg": 60})],
 "sway": [("sway", 1, 1, {"show": ["sway"], "startDeg": 230}), ("midClose", 1, 1, S), ("crown", 1, 1, S)],
 "typhoon": [("topDown", 1, 1, {"startDeg": 179}), ("profile", 1, 1, {"show": ["sway"], "startDeg": 108}), ("top", 1, 1, S)],
 "quake": [("foundation", 1, 1), ("riseDolly", 1, 1), ("cutWide", 1, 1)],
 "limits": [("foundation2", 1, 1), ("damper", 1, 1, {"startDeg": 40}), ("cutZ", 1, 1, {"startDeg": 340})],
 "record": [("barsRecord", 0, 1), ("barsRecord", 1, 1, {"startDeg": 20, "radius": 200})],
 "outro": [("damperWide", 1, 1, {"startDeg": 100}), ("wide", 1, 1, {"startDeg": 179}), ("aerial", 1, 1, {"startDeg": 179})],
}
MAP["floors"][0] = ("facade", 0.45, 0.6)
