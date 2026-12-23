#!/usr/bin/env python3
"""Gán góc máy cho các đoạn (parts) của tập nhóm c1 theo nội dung lời dẫn (đợt 2).

    python3 docs/requests/c1_cameras.py XTN16 XTN27 ...

Mỗi cảnh được xếp vào một CHỦ ĐỀ theo từ khoá trong id cảnh + lời dẫn (móng, lõi, sàn, đỉnh, cấu tạo,
người/tiền, toàn cảnh...). Mỗi chủ đề có một danh sách (góc máy, tiến độ); đoạn tiếp theo lấy cặp ít dùng nhất,
khác góc của đoạn liền trước. Giữ nguyên overlays, id cảnh, số cảnh, số đoạn. Thêm đạo cụ site_life (life, lifeTop)
và các góc cận công trường vào episode.json nếu chưa có.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
from script_check import scene_lines  # noqa: E402

TOPICS = [  # (chủ đề, regex) xét theo thứ tự
    ("found", r"móng|cọc|khoan|bè |bè móng|nền đất|đất yếu|cát|sét|lún|đào|địa chất"),
    ("people", r"người|thợ|công nhân|quốc tịch|lao động|kỹ sư"),
    ("money", r"tiền|usd|đô|nợ|vay|tỷ|triệu|ngân sách|chi phí|giá|bán|khủng hoảng|đầu tư|vốn"),
    ("core", r"lõi|leo|ván khuôn|bơm|bê tông|cần cẩu|cẩu|thép cốt"),
    ("floors", r"sàn|kính|mặt dựng|tầng|khung|cột"),
    ("top", r"đỉnh|chóp|cất nóc|cao nhất|vương miện|ngọn|đèn"),
    ("struct", r"mặt cắt|cấu tạo|chữ y|cánh|gió|lắc|dao động|quả lắc|giảm chấn|nghiêng|bên trong"),
]


def pools(stage):
    f, e, m, l = stage["found"], stage["early"], stage["mid"], stage["late"]
    D = [1, 1]
    return {
        "found": [("foundation", f), ("life", f), ("pilesClose", f), ("lifeCar", f), ("raftTop", [f[1], f[1]]), ("foundation2", f), ("baseClose", [f[1], f[1]]), ("topDown", [f[1], f[1]])],
        "core": [("frontier", e), ("lifeTop", e), ("coreClose", e), ("riseDolly", m), ("lifeTop2", m), ("cut", [m[0], m[0]]), ("midClose", e)],
        "floors": [("facade", m), ("lifeTop", m), ("midClose", m), ("frontier", m), ("street", m), ("profile", l), ("cutZ", [m[1], m[1]])],
        "top": [("crown", l), ("spireUp", [l[1], 1]), ("lifeTop2", l), ("cutTop", D), ("top", D), ("profile", D)],
        "struct": [("cut", D), ("cutZ", D), ("topDown", D), ("cutWide", D), ("cutTop", D), ("midClose", D), ("facade", D)],
        "people": [("life", e), ("lifeTop", m), ("lifeCar", e), ("lifeTop2", l), ("baseClose", e), ("street", m)],
        "money": [("aerial", D), ("street", D), ("profile", D), ("wide", D), ("baseClose", D), ("low", D), ("riseDolly", D)],
        "any": [("hero", D), ("wide", D), ("low", D), ("aerial", D), ("profile", D), ("street", D), ("top", D), ("topDown", D), ("midClose", D), ("riseDolly", D),
                ("crown", D), ("baseClose", D), ("cutWide", D), ("spireUp", D), ("facade", D)],
    }


ID_TOPIC = {"hook": "any", "map": "any", "record": "any", "recap": "any", "outro": "any", "rename": "any", "intro": "any",
            "height": "top", "money": "money", "loan": "money", "crisis": "money", "cost": "money", "debt": "money",
            "cut": "struct", "wind": "struct", "section": "struct", "damper": "struct", "sway": "struct", "design": "struct"}
ORBIT = {"hero", "wide", "top", "crown", "aerial", "street", "spireUp", "baseClose", "midClose", "topDown", "profile", "city", "close", "side", "north", "tower"}
ZOOM = {"frontier": [1, 0.45, 0.9], "coreClose": [-0.8, 0.35, 0.6]}


def cap(v):
    return 2 if v.startswith(("cut", "foundation", "piles")) or v in ("riseDolly", "facade", "spireUp", "raftTop", "damper", "low") else 4


def rot(d, deg):
    import math
    a = math.radians(deg)
    return [round(d[0] * math.cos(a) + d[2] * math.sin(a), 3), d[1], round(-d[0] * math.sin(a) + d[2] * math.cos(a), 3)]


LIFE_VIEWS = {
    "life": {"preset": "zoomDetail", "target": "life:0", "dir": [1, 0.35, 0.8], "fromDist": 34, "toDist": 14},
    "lifeCar": {"preset": "zoomDetail", "target": "life:101", "dir": [-0.7, 0.4, 1], "fromDist": 30, "toDist": 13},
    "lifeTop": {"preset": "zoomDetail", "target": "lifeTop:0", "dir": [1, 0.55, 0.7], "fromDist": 40, "toDist": 18},
    "lifeTop2": {"preset": "zoomDetail", "target": "lifeTop:3", "dir": [-0.6, 0.45, -1], "fromDist": 32, "toDist": 14},
}
ZOOM.update({k: v["dir"] for k, v in LIFE_VIEWS.items()})


def life_props(base_r, era="modern"):
    p = [{"id": "life", "type": "site_life", "era": era, "pos": [base_r + 22, 0, base_r * 0.4 + 8], "workers": 16, "spread": 14, "stacks": 3,
          "vehicles": [] if era == "ancient" else [{"kind": "excavator", "from": [-6, -10], "to": [-6, -10]}, {"kind": "mixer", "from": [-20, 14], "to": [24, 14], "speed": 3},
                                                    {"kind": "dump", "from": [22, -14], "to": [-22, -14], "speed": 4}]}]
    p.append({"id": "lifeTop", "type": "site_life", "era": era, "follow": "frontier", "workers": 10, "spread": 7, "stacks": 1, "work": "mix"})
    return p


def assign(code, stage, base_r, era="modern", extra_views=None, pool_over=None, finish_hide=("life", "lifeTop"), life=True):
    f = ROOT / "episodes" / code / "episode.json"
    e = json.loads(f.read_text(encoding="utf-8"))
    text = dict((sid, " ".join(lines)) for sid, lines in scene_lines((f.parent / "script.md").read_text(encoding="utf-8")))
    if life:
        ids = {p["id"] for p in e["props"]}
        e["props"] += [p for p in life_props(base_r, era) if p["id"] not in ids]
        lv = json.loads(json.dumps(LIFE_VIEWS))
        if era == "ancient":  # không có xe: neo vào một người thợ
            lv["lifeCar"]["target"] = "life:5"
        e.setdefault("views", {}).update(lv)
    if extra_views:
        e.setdefault("views", {}).update(extra_views)
    P = pools(stage)
    P.update(pool_over or {})
    used, prev = {}, None
    for s in e["shots"]:
        topic = ID_TOPIC.get(s["id"])
        if not topic:
            hay = (s["id"] + " " + text.get(s["id"], "")).lower()
            score = {t: len(re.findall(rx, hay)) for t, rx in TOPICS}
            best = max(score, key=lambda t: score[t])
            topic = best if score[best] else "any"
        parts = s.get("parts") or [s]
        for k, part in enumerate(parts):
            pool = P[topic] if k == 0 or topic == "any" else P[topic] + P["any"]
            cands = sorted(pool, key=lambda c: (used.get(c[0], 0), pool.index(c)))
            ok = [c for c in cands if c[0] != prev and used.get(c[0], 0) < cap(c[0])]
            if not ok:
                ok = sorted([c for c in P["any"] if c[0] != prev], key=lambda c: used.get(c[0], 0))
            view, prog = ok[0]
            n = used.get(view, 0)
            used[view] = n + 1
            prev = view
            cam = {"view": view}
            if n:  # lần dùng lại: đổi hướng nhìn và thời điểm để không ra cùng một hình
                if view in ZOOM:
                    cam["dir"] = rot(ZOOM[view], n * 100)
                elif view in ORBIT:
                    cam["startDeg"] = (37 + n * 71) % 360
                if prog[1] > prog[0]:
                    t = [0.5, 0.1, 0.8, 0.3, 0.65][n % 5]
                    a0 = prog[0] + (prog[1] - prog[0]) * t
                    prog = [round(a0, 3), round(min(prog[1], a0 + (prog[1] - prog[0]) * 0.35), 3)]
            part["camera"] = cam
            part["progress"] = list(prog)
            hide = [h for h in part.get("hide", []) if h not in finish_hide]
            if prog[0] >= 0.99 or view in ("aerial", "profile", "topDown", "wide"):
                hide += [h for h in finish_hide]
            if view.startswith("cut") or view.startswith("foundation") or view == "damper":
                hide += [h for h in ("city", "town") if any(p["id"] == h for p in e["props"])]
            if hide:
                part["hide"] = sorted(set(hide))
            else:
                part.pop("hide", None)
    f.write_text(json.dumps(e, ensure_ascii=False, indent=2), encoding="utf-8")
    print(code, "ok", sum(len(s.get("parts") or [s]) for s in e["shots"]), "đoạn", dict(sorted(used.items(), key=lambda x: -x[1])))


# Tiến độ theo từng tập (số, không dùng tên giai đoạn để khỏi lệch khi builder đổi).
CONCRETE = {"found": [0.02, 0.12], "early": [0.16, 0.38], "mid": [0.4, 0.7], "late": [0.75, 0.9]}
CFG = {
    "XTN16": dict(stage=CONCRETE, base_r=66),
    "XTN27": dict(stage=CONCRETE, base_r=40, pool_over={"struct": [("damper", [1, 1]), ("cut", [1, 1]), ("sway", [1, 1]), ("cutZ", [1, 1]), ("topDown", [1, 1]), ("cutWide", [1, 1]), ("cutTop", [1, 1]), ("midClose", [1, 1])]},
                  extra_views={"sway": {"preset": "orbit", "center": [0, 250, 0], "radius": 900, "height": -150, "startDeg": 260, "sweep": 8, "fov": 38}}),
    "XTN39": dict(stage=CONCRETE, base_r=32),
    "XTN48": dict(stage={"found": [0.02, 0.12], "early": [0.16, 0.36], "mid": [0.4, 0.65], "late": [0.68, 0.78]}, base_r=40),
    "XTN54": dict(stage={"found": [0.02, 0.12], "early": [0.16, 0.3], "mid": [0.32, 0.5], "late": [0.7, 1.0]}, base_r=70),
    "XTN50": dict(stage={"found": [0.01, 0.05], "early": [0.06, 0.25], "mid": [0.36, 0.55], "late": [0.6, 0.72]}, base_r=8, era="ancient",
                  pool_over={"struct": [("side", [0.78, 0.8]), ("cut", [0.8, 0.8]), ("north", [0.85, 0.97]), ("cutZ", [0.8, 0.8]), ("close", [0.75, 0.8]),
                                        ("foundation", [0.8, 0.8]), ("north", [0.92, 0.97]), ("side", [1, 1]), ("midClose", [0.8, 0.8])]}),
    "XTN11": dict(stage={"found": [0.01, 0.08], "early": [0.1, 0.5], "mid": [0.6, 0.84], "late": [0.86, 0.97]}, base_r=16, era="ancient"),
    "XTN53": dict(stage={"found": [0.01, 0.05], "early": [0.06, 0.25], "mid": [0.25, 0.45], "late": [0.45, 0.8]}, base_r=22,
                  pool_over={"money": [("city", [1, 1]), ("street", [1, 1]), ("aerial", [1, 1]), ("profile", [1, 1]), ("baseClose", [1, 1]), ("city", [0.5, 0.6]), ("wide", [1, 1])]}),
}

if __name__ == "__main__":
    for c in sys.argv[1:]:
        assign(c, **CFG[c])
