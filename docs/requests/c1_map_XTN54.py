from c1_apply import bars_view
G = ["ghost"]
PROPS = [{"id": "ghost", "type": "tower_ghost"},
         {"id": "city", "type": "city_blocks", "style": "low", "inner": 380, "outer": 1600, "cell": 120, "density": 0.6, "seed": 54},
         {"id": "barsBurj", "type": "bars", "pos": [-300, 0, -300], "height": 110, "items": [{"value": 828, "text": "828 m", "label": "Burj Khalifa"}, {"value": 1000, "text": "hơn 1.000 m", "label": "Jeddah Tower (thiết kế)", "ghost": True}]},
         {"id": "barsCost", "type": "bars", "pos": [300, 0, 300], "rotY": 180, "height": 100, "items": [{"value": 4.6, "text": "4,6 tỷ riyal", "label": "hợp đồng 2011"}, {"value": 7.2, "text": "7,2 tỷ riyal", "label": "hợp đồng 2024"}]}]
VIEWS = {"barsBurj": bars_view("barsBurj", 110, -12), "barsCost": bars_view("barsCost", 100, 168)}
MAP = {
 "hook": [("designWide", 1, 1), ("riseDolly", 1, 1, {}, G), ("hero", 1, 1)],
 "map": [("aerial", 1, 1), ("designWide", 1, 1, {"startDeg": 200})],
 "design": [("topDown", 1, 1), ("profile", 1, 1), ("midClose", 1, 1, {}, G)],
 "burj": [("barsBurj", 0, 1), ("barsBurj", 1, 1, {"startDeg": 20, "radius": 220})],
 "start": [("lifeCar", 0, 0.02), ("life", 0.01, 0.03), ("aerial", 0, 0, {"startDeg": 120})],
 "piles": [("pilesClose", 0.03, 0.08), ("foundation", 0.04, 0.08), ("lifeTop", 0.04, 0.07)],
 "raft": [("foundation2", 0.1, 0.12), ("topDown", 0.12, 0.12, {"startDeg": 200})],
 "system": [("cut", 1, 1, {}, G), ("cutZ", 1, 1, {}, G), ("cutZ", 0.4, 0.4, {"startDeg": 20}, G)],
 "cut": [("cutWide", 1, 1, {}, G), ("cut", 0.4, 0.4, {"startDeg": 110}, G)],
 "rise": [("frontier", 0.2, 0.45, {}, G), ("coreClose", 0.25, 0.45, {}, G), ("lifeTop2", 0.3, 0.45, {}, G)],
 "halt": [("hero", 0.55, 0.55, {"startDeg": 120}), ("baseClose", 0.55, 0.55, {}, G), ("frontier", 0.55, 0.55, {"dir": [0.3, 0.6, -1]}, G)],
 "hiatus": [("low", 0.6, 0.6), ("street", 0.62, 0.62), ("frontier", 0.6, 0.6, {"dir": [-1, 0.3, -0.5]}, G)],
 "tender": [("profile", 0.65, 0.65, {"startDeg": 300}), ("wide", 0.65, 0.65)],
 "resume": [("lifeTop", 0.68, 0.75, {}, G), ("frontier", 0.7, 0.75, {"dir": [-1, 0.45, 0.4]}, G), ("coreClose", 0.7, 0.8, {}, G)],
 "money": [("barsCost", 0, 0.6), ("hero", 0.8, 0.8, {"startDeg": 250}), ("baseClose", 0.8, 0.8, {"startDeg": 60}, G)],
 "cost": [("barsCost", 1, 1, {"startDeg": 200, "radius": 200}), ("midClose", 0.85, 0.85, {}, G), ("low", 0.85, 0.85, {"startDeg": 200})],
 "speed": [("riseDolly", 0.85, 1, {}, G), ("frontier", 0.9, 1, {"dir": [0.3, 0.5, -1]}, G), ("lifeTop2", 0.9, 1, {}, G)],
 "progress": [("cutWide", 1, 1, {"startDeg": 100}, G), ("cutZ", 1, 1, {"startDeg": 340}, G)],
 "facade": [("facade", 0.85, 1, {}, G), ("midClose", 1, 1, {"startDeg": 250}, G)],
 "city": [("wide", 1, 1), ("aerial", 1, 1, {"startDeg": 300})],
 "remaining": [("designWide", 1, 1, {"startDeg": 100}), ("low", 1, 1, {"startDeg": 60})],
 "lesson": [("profile", 1, 1, {"startDeg": 150}), ("top", 1, 1, {}, G)],
 "outro": [("designWide", 1, 1, {"startDeg": 300}), ("hero", 1, 1, {"startDeg": 20}), ("low", 1, 1, {"startDeg": 300})],
}
