# XTN25 Trạm ISS (đợt 2, nhóm c1): góc máy theo dòng "// Hình:" của script.md.
# Trạm ở gốc toạ độ, trục module dọc z (Zvezda z=-27 ... Harmony z=13), giàn dọc x ở y=4,6, z=6; Trái Đất bên dưới.
# 25 bộ phận lắp lần lượt: bộ phận thứ i bay vào trong khoảng tiến độ [i/25, (i+0.85)/25].
from c1_apply import bars_view
H = 34
BP = [0, -30, 75]
def bars(i, items):
    return {"id": i, "type": "bars", "pos": BP, "height": H, "items": items}
SP = lambda i, kind, **k: {"id": i, "type": "tower_space", "kind": kind, **k}
PROPS = [
 bars("barsMoney", [{"value": 150, "text": "~150 tỷ USD", "label": "cả chương trình, gồm đối tác (ước tính, đến 2015)"}, {"value": 118, "text": "~118 tỷ USD", "label": "riêng NASA (đến 2022)"}]),
 bars("barsPartners", [{"value": 12, "text": "12 tỷ USD", "label": "Nga"}, {"value": 5, "text": "5 tỷ USD", "label": "châu Âu"}, {"value": 5, "text": "5 tỷ USD", "label": "Nhật"},
                       {"value": 2, "text": "2 tỷ USD", "label": "Canada"}]),
 bars("barsOps", [{"value": 4.1, "text": "~4,1 tỷ USD", "label": "mỗi năm, tài khóa 2023–2024"}, {"value": 3, "text": "~3 tỷ USD", "label": "mỗi năm, giai đoạn 2013–2023"}]),
 bars("barsPlan", [{"value": 8, "text": "8 tỷ USD", "label": "dự toán năm 1984"}, {"value": 16, "text": "16 tỷ USD", "label": "dự toán sau đó"}, {"value": 150, "text": "~150 tỷ USD", "label": "ước tính đến 2015", "ghost": True}]),
 SP("rocketWhy", "rocket", model="proton", cutaway=True, flame=False, pos=[-48, -22, 30]),
 SP("rocketP", "rocket", model="proton", separate=True, pos=[0, -40, -160]),
 SP("orbitD", "orbit", radius=40, pos=[0, 120, -700]),
 SP("badges", "badges", radius=62),
 SP("shuttle", "shuttle", pos=[3, -13, 22], rotY=90, payload=None),
 SP("armCore", "arm", base=[-1, -9.5, 15], tip=[0, -3.5, 3.5], holds={"len": 5.5, "r": 2.3, "axis": "z", "offset": [0, 0, -2], "color": 14672872}),
 SP("evaC", "astronaut", suit="eva", pose="work", pos=[2.9, 1.0, -9.6], rotY=-70, tether=[2.4, 2.2, -11]),
 SP("cables", "cables", points=[[2.1, 0.6, -13], [2.7, 1.6, -10.5], [2.6, 1.8, -8.5], [2.4, 1.2, -6.2]]),
 SP("armR", "arm", base=[0, 2.4, 6], tip=[3, 6.5, 19], up=[1, 0.2, 0], holds={"len": 7.2, "r": 2.2, "axis": "z", "offset": [-3, -6.5, 0]}),
 SP("eva1", "astronaut", suit="eva", pose="rail", pos=[10, 6.9, 4.6], rotY=20, tether=[9, 6.95, 7.1]),
 SP("armE", "arm", base=[2, 6.9, 7], tip=[14, 9.5, 2.5], up=[0, 1, 0.3], holds={"len": 2.6, "r": 0.7, "axis": "x", "offset": [0, -1.3, 0], "color": 9474192}),
 SP("crewA", "astronaut", suit="crew", pose="float", pos=[-0.5, -1.2, 5.0], rotY=90),
 SP("crewB", "astronaut", suit="crew", pose="work", pos=[-0.6, -1.4, 13.6], rotY=-90),
 SP("crewC", "astronaut", suit="crew", pose="float", pos=[-0.5, -1.0, -26], rotY=90),
 SP("soyuz", "capsule", model="soyuz", pos=[0, -6.4, -14]),
 SP("progress", "capsule", model="progress", pos=[0, -6.5, -27]),
 SP("tug", "capsule", model="tug", burn=True, pos=[0, -2, -42]),
 SP("reentry", "reentry", size=150, pos=[30, -6, 0]),
 SP("compare", "compare", pos=[0, -42, 0]),
 SP("nightEarth", "earth", radius=6085, sun=[0.6, -0.05, 0.4], rot=[0.35, 1.4, 0.1], pos=[0, -6300, 0]),
 SP("streams", "streams", to=[0, 26, 34], **{"from": [[50, 4.6, 6], [-50, 4.6, 6], [20, 1, 6], [-20, 1, 6], [6, 0, 13], [-7.5, 0, 13], [0, 0, -27], [0, -10, -4], [0, 2, -14], [35, 4.6, 6]]}),
]
ALL = [p["id"] for p in PROPS if p["type"] != "bars"]
DEFAULT_HIDE = ALL
CREW = ["crewA", "crewB", "crewC"]
S = lambda *ids, **k: {"show": list(ids), **k}
def cut(off, center, radius, height, deg, sweep=8, fov=45):
    return {"preset": "sectionCut", "axis": "x", "cutFrom": off, "cutTo": off, "center": center, "radius": radius, "height": height, "startDeg": deg, "sweep": sweep, "fov": fov}
VIEWS = {
 "hookRun": {"preset": "dolly", "from": [-70, 9, 30], "to": [65, 22, 38], "target": [-30, 2, 6], "targetEnd": [40, 0, 6], "fov": 46},
 "whyRocket": {"preset": "orbit", "center": [-48, -8, 30], "radius": 46, "height": 6, "startDeg": 60, "sweep": 14, "fov": 45},
 "whyWide": {"preset": "orbit", "center": [-20, -8, 20], "radius": 150, "height": 30, "startDeg": 40, "sweep": 14},
 "orbitView": {"preset": "orbit", "center": [0, 120, -700], "radius": 150, "height": 70, "startDeg": 20, "sweep": 25, "fov": 45},
 "orbitClose": {"preset": "orbit", "center": [0, 120, -700], "radius": 95, "height": 24, "startDeg": 120, "sweep": 25, "fov": 45},
 "badgeWide": {"preset": "orbit", "center": [0, 6, 0], "radius": 165, "height": 40, "startDeg": 150, "sweep": 25},
 "protonView": {"preset": "orbit", "center": [0, -40, -160], "radius": 70, "height": 12, "startDeg": 70, "sweep": 18, "fov": 50},
 "zaryaWings": {"preset": "orbit", "center": [0, 0, -14], "radius": 34, "height": 10, "startDeg": 50, "sweep": 20},
 "coreShuttle": {"preset": "orbit", "center": [0, -7, 5], "radius": 70, "height": 22, "startDeg": 60, "sweep": 16},
 "coreClose": {"preset": "zoomDetail", "target": [0, -2, -5], "dir": [1, -0.3, 0.6], "fromDist": 32, "toDist": 18},
 "portCut": cut(0, [0, 0, -9], 22, 2, 90, 6),
 "cablesView": {"preset": "zoomDetail", "target": [2.5, 1.5, -9.5], "dir": [1, 0.35, 0.25], "fromDist": 9, "toDist": 5.5, "fovFrom": 50, "fovTo": 45},
 "cablesWide": {"preset": "orbit", "center": [1.5, 0.8, -10], "radius": 20, "height": 6, "startDeg": 40, "sweep": 20},
 "robotView": {"preset": "orbit", "center": [1, 2, 13], "radius": 46, "height": 16, "startDeg": 60, "sweep": 18},
 "robotClose": {"preset": "zoomDetail", "target": [0, 0, 15.5], "dir": [1, 0.25, 0.3], "fromDist": 24, "toDist": 13},
 "robotTip": {"preset": "zoomDetail", "target": [3, 6.5, 19], "dir": [0.6, 0.7, 1], "fromDist": 18, "toDist": 10},
 "crewHatch": cut(0, [0, 0, 6], 16, 1.5, 90, 8, 55),
 "crewCut": cut(0, [0, -0.3, 9], 26, 3, 92, 8, 50),
 "cutCrew2": cut(0, [0, -0.3, -22], 24, 2, 88, 8, 50),
 "trussClose": {"preset": "zoomDetail", "target": [13.5, 4.6, 6], "dir": [0.5, 0.6, 1], "fromDist": 30, "toDist": 16},
 "arrayClose": {"preset": "zoomDetail", "target": [42, 4.6, 14], "dir": [0.3, 1, 0.4], "fromDist": 30, "toDist": 16},
 "evaView": {"preset": "orbit", "center": [11, 7.5, 5], "radius": 14, "height": 4, "startDeg": 30, "sweep": 20, "fov": 50},
 "evaClose": {"preset": "zoomDetail", "target": [10, 7.9, 4.6], "dir": [0.8, 0.3, 1], "fromDist": 6, "toDist": 3.6, "fovFrom": 50, "fovTo": 45},
 "compareView": {"preset": "orbit", "center": [0, -28, -6], "radius": 170, "height": 95, "startDeg": 30, "sweep": 18},
 "compareLow": {"preset": "orbit", "center": [0, -30, -10], "radius": 120, "height": 6, "startDeg": 160, "sweep": 16, "fov": 45},
 "sensorsView": {"preset": "orbit", "center": [0, 10, 18], "radius": 110, "height": 50, "startDeg": 20, "sweep": 18},
 "sensorsClose": {"preset": "zoomDetail", "target": [0, 20, 30], "dir": [0.4, 0.4, 1], "fromDist": 45, "toDist": 28},
 "visitView": {"preset": "orbit", "center": [0, -4, -18], "radius": 55, "height": -8, "startDeg": 70, "sweep": 22, "lookUp": 2},
 "visitClose": {"preset": "zoomDetail", "target": [0, -6, -14], "dir": [1, -0.25, 0.4], "fromDist": 16, "toDist": 10},
 "endTug": {"preset": "orbit", "center": [0, -2, -36], "radius": 40, "height": 6, "startDeg": 120, "sweep": 18},
 "endBurn": {"preset": "orbit", "center": [10, -4, 0], "radius": 190, "height": 25, "startDeg": 160, "sweep": 14},
 "nightView": {"preset": "dolly", "from": [45, 9, 32], "to": [62, 16, 46], "target": [-1400, -360, -1000], "fov": 50},
 "away": {"preset": "dolly", "from": [60, 15, 90], "to": [180, 90, 260], "target": [0, 0, 0], "fov": 45},
}
for b, d in {"barsMoney": -15, "barsPartners": 15, "barsOps": -25, "barsPlan": 20}.items():
    VIEWS[b] = bars_view(b, H, d)
MAP = {
 "hook": [("hookRun", 1, 1), ("hero", 1, 1), ("wide", 1, 1, {"startDeg": 200})],
 "why": [("whyRocket", 1, 1, S("rocketWhy")), ("whyWide", 1, 1, S("rocketWhy")), ("profile", 1, 1)],
 "orbit": [("orbitView", 1, 1, S("orbitD")), ("orbitClose", 1, 1, S("orbitD")), ("below", 1, 1)],
 "partners": [("hero", 1, 1, S("badges", startDeg=80)), ("badgeWide", 1, 1, S("badges")), ("lab", 1, 1)],
 "zarya": [("protonView", 0, 0, S("rocketP")), ("zaryaWings", 0.034, 0.034), ("russian", 0.034, 0.034)],
 "core": [("coreShuttle", 0.035, 0.035, S("shuttle", "armCore")), ("coreClose", 0.035, 0.035, S("shuttle", "armCore")), ("portCut", 0.075, 0.075)],
 "cables": [("cablesView", 0.15, 0.15, S("evaC", "cables")), ("cablesWide", 0.16, 0.16, S("evaC", "cables"))],
 "robot": [("robotView", 0.35, 0.35, S("armR")), ("robotClose", 0.35, 0.35, S("armR")), ("robotTip", 0.35, 0.35, S("armR"))],
 "crew": [("crewHatch", 0.3, 0.36, S("crewA")), ("russian", 0.36, 0.42)],
 "order": [("hero", 0.16, 0.16, {"startDeg": 70}), ("trussRun", 0.5, 0.5), ("array", 0.88, 0.88)],
 "truss": [("arrive", 0.2, 0.28), ("trussClose", 0.3, 0.4), ("hero", 0.45, 0.54, {"startDeg": 120})],
 "power": [("low", 0.54, 0.7), ("arrayClose", 0.7, 0.85), ("arrayEdge", 0.88, 0.92)],
 "eva": [("evaView", 0.8, 0.8, S("eva1", "armE")), ("evaClose", 0.85, 0.85, S("eva1", "armE")), ("radiator", 0.9, 0.9)],
 "wide": [("wide", 0.5, 0.5), ("hero", 0.5, 0.5, {"startDeg": 250}), ("arriveSide", 0.5, 0.5)],
 "money": [("barsMoney", 1, 1), ("hero", 1, 1, {"startDeg": 150}), ("frontier", 1, 1)],
 "money2": [("barsPartners", 1, 1), ("node", 1, 1), ("russian", 1, 1)],
 "money3": [("barsOps", 1, 1), ("crewCut", 1, 1, S(*CREW)), ("hero", 1, 1, {"startDeg": 300})],
 "money4": [("barsPlan", 1, 1), ("top", 1, 1)],
 "cut": [("cutCrew2", 1, 1, S(*CREW)), ("cut", 1, 1), ("columbus", 1, 1)],
 "compare": [("compareView", 1, 1, S("compare")), ("compareLow", 1, 1, S("compare")), ("cupola", 1, 1)],
 "sensors": [("sensorsView", 1, 1, S("streams")), ("sensorsClose", 1, 1, S("streams"))],
 "visitors": [("visitView", 1, 1, S("soyuz", "progress")), ("visitClose", 1, 1, S("soyuz", "progress"))],
 "end": [("endTug", 1, 1, S("tug")), ("endBurn", 1, 1, S("tug", "reentry"))],
 "lesson": [("hero", 1, 1, S("badges", startDeg=200)), ("badgeWide", 1, 1, S("badges", startDeg=330)), ("wide", 1, 1, {"startDeg": 40})],
 "outro": [("nightView", 1, 1, S("nightEarth")), ("hero", 1, 1, S("nightEarth", startDeg=320)), ("away", 1, 1, S("nightEarth"))],
}
