#!/usr/bin/env python3
"""Vòng sửa tự động sau c1_cameras.py: chấm cảnh (tools/shot_audit.py), đoạn nào TRỐNG/PHẲNG/LẶP thì đổi
sang góc khác (ưu tiên góc ít dùng nhất, giữ tiến độ của đoạn), chấm lại, tối đa N vòng.

    python3 docs/requests/c1_fix.py XTN16 [--rounds 3] [--views hero,cut,...]
"""
import argparse, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from shot_audit import audit  # noqa: E402
sys.path.insert(0, str(Path(__file__).resolve().parent))
from c1_cameras import ORBIT, ZOOM, rot  # noqa: E402

TOWER = ["midClose", "baseClose", "crown", "coreClose", "lifeTop2", "life", "lifeCar", "lifeTop", "hero", "street", "cutZ", "cut",
         "riseDolly", "facade", "raftTop", "top", "low", "wide", "profile", "aerial", "topDown", "cutTop", "frontier", "spireUp"]


def parts_of(e):
    for s in e["shots"]:
        for i, p in enumerate(s.get("parts") or [s]):
            yield f"{s['id']}~{i + 1}", p


def run(code, rounds, views, lock=()):
    f = ROOT / "episodes" / code / "episode.json"
    for r in range(rounds):
        _, n, bad = audit(code)
        lim = int(n * 0.10)
        rep = [b for b in bad if b[1] == "LẶP"]
        hard = [b for b in bad if b[1] != "LẶP"]
        print(f"{code} vòng {r}: {len(bad)}/{n} (LẶP {len(rep)}, giới hạn {lim})", flush=True)
        todo = hard + (rep if len(rep) > lim else [])
        if not todo:
            return True
        e = json.loads(f.read_text(encoding="utf-8"))
        P = dict(parts_of(e))
        used = {}
        for _, p in P.items():
            used[p["camera"].get("view")] = used.get(p["camera"].get("view"), 0) + 1
        order = list(P)
        for sid, kind, why in todo:
            if sid.split("~")[0] in lock:  # đoạn đã gán tay: đổi đoạn trùng với nó thay vì nó
                other = why.split("giống ")[-1].split(" (")[0] if kind == "LẶP" else None
                if not other or other.split("~")[0] in lock:
                    continue
                sid = other
            p = P.get(sid)
            if not p:
                continue
            i = order.index(sid)
            near = {P[order[j]]["camera"].get("view") for j in (i - 1, i + 1) if 0 <= j < len(order)}
            cur = p["camera"].get("view")
            cands = [v for v in views if v != cur and v not in near]
            if kind == "TRỐNG":  # góc gần hơn
                cands = [v for v in cands if v not in ("wide", "profile", "aerial", "topDown", "top", "spireUp")]
            v = min(cands, key=lambda v: (used.get(v, 0), views.index(v)))
            used[v] = used.get(v, 0) + 1
            n = used[v] - 1
            p["camera"] = {"view": v}
            if n and v in ORBIT:
                p["camera"]["startDeg"] = (37 + n * 71 + r * 23) % 360
            elif n and v in ZOOM:
                p["camera"]["dir"] = rot(ZOOM[v], n * 100 + r * 30)
            if v.startswith("life"):
                p["hide"] = [h for h in p.get("hide", []) if not h.startswith("life")]
                if p["progress"][0] >= 0.99:
                    p["progress"] = [0.5, 0.55]
        f.write_text(json.dumps(e, ensure_ascii=False, indent=2), encoding="utf-8")
    _, n, bad = audit(code)
    print(f"{code} cuối: {len(bad)}/{n}", [b[:2] for b in bad])
    return False


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("codes", nargs="+")
    ap.add_argument("--rounds", type=int, default=3)
    ap.add_argument("--views", default=",".join(TOWER))
    ap.add_argument("--lock", default="", help="id cảnh đã gán tay, không đổi")
    a = ap.parse_args()
    for c in a.codes:
        run(c, a.rounds, a.views.split(","), set(filter(None, a.lock.split(","))))
