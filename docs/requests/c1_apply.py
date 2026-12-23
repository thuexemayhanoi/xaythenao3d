#!/usr/bin/env python3
"""Gán tay góc máy cho từng đoạn theo dòng "// Hình:" của script.md (đợt 2, nhóm c1).
Mỗi tập: MAP[id cảnh] = [(góc, p0, p1, {thêm vào camera}), ...]; PROPS thêm đạo cụ (bars...).
    python3 docs/requests/c1_apply.py XTN16
"""
import importlib, json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
LIFE = ("life", "lifeCar", "lifeTop", "lifeTop2")


def bars_view(pid, h, deg=0, r=2.6, sweep=20):
    return {"preset": "orbit", "center": f"{pid}:0", "radius": h * r, "height": h * 0.45, "startDeg": deg, "sweep": sweep, "fov": 40}

def hall_views(i):
    return {f"{i}View": {"preset": "orbit", "center": f"{i}:0", "radius": 22, "height": 2.5, "startDeg": 200, "sweep": 25, "fov": 60},
            f"{i}Counters": {"preset": "zoomDetail", "target": f"{i}:1", "dir": [1, 0.4, 1], "fromDist": 26, "toDist": 14, "fovFrom": 55, "fovTo": 48},
            f"{i}Cut": {"preset": "orbit", "center": f"{i}:2", "radius": 70, "height": 5, "startDeg": 75, "sweep": 15, "fov": 50}}


def apply(code, MAP, props=(), views=None, hide_far=("city", "town"), default_hide=(), sky=None):
    f = ROOT / "episodes" / code / "episode.json"
    e = json.loads(f.read_text(encoding="utf-8"))
    have = {p["id"] for p in e["props"]}
    e["props"] = [p for p in e["props"] if p["id"] not in {q["id"] for q in props}] + list(props)
    if views:
        e.setdefault("views", {}).update(views)
    bars = {p["id"] for p in e["props"] if p["type"] == "bars"}
    for s in e["shots"]:
        m = MAP.get(s["id"])
        if not m:
            continue
        assert len(m) == len(s["parts"]), (s["id"], len(m), len(s["parts"]))
        if sky and s["id"] in sky:
            s["sky"] = sky[s["id"]]
            for p in s["parts"]:
                p["sky"] = sky[s["id"]]
        for p, (v, a, b, *ex) in zip(s["parts"], m):
            cam = dict(ex[0]) if ex else {}
            show = set(cam.pop("show", []))
            p["camera"] = {"view": v, **cam}
            p["progress"] = [a, b]
            hide = (set(bars) - {v}) | (set(default_hide) - show)
            if v in ("life", "lifeCar"):
                hide |= {"lifeTop"}
            elif v.startswith("lifeTop"):
                hide |= {"life"}
            else:
                hide |= {"life", "lifeTop"}
            if v.startswith(("cut", "found", "piles", "damper")) or v in bars:
                hide |= {h for h in hide_far if h in have}
            for x in ex[1:]:
                hide |= set(x)
            p["hide"] = sorted(h for h in hide if h in {q["id"] for q in e["props"]})
    f.write_text(json.dumps(e, ensure_ascii=False, indent=2), encoding="utf-8")
    print(code, "ok")


if __name__ == "__main__":
    for c in sys.argv[1:]:
        mod = importlib.import_module(f"c1_map_{c}")
        apply(c, mod.MAP, getattr(mod, "PROPS", ()), getattr(mod, "VIEWS", None), default_hide=getattr(mod, "DEFAULT_HIDE", ()), sky=getattr(mod, "SKY", None))
