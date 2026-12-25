#!/usr/bin/env python3
"""Chấm hình từng cảnh, không cần xem bằng mắt: cảnh trống, cảnh phẳng, góc quay lặp.

    python3 tools/shot_audit.py XTN01 XTN24          # vài tập
    python3 tools/shot_audit.py --jobs 3             # cả 55 tập
    python3 tools/shot_audit.py XTN24 --sheet DIR    # thêm bảng ảnh mọi cảnh (DIR/XTN24.jpg)
    python3 tools/shot_audit.py XTN24 --still hook~2 --at 0.5 --out a.png   # chỉ một khung của một đoạn

TRỐNG: công trình + đạo cụ chiếm < 4% khung ở giữa cảnh (tính cả bóng đổ).
PHẲNG: gần như không có đường nét (mặt đất, mặt tường trơn choán khung).
NỀN XA: hơn 35% khung là nền xa vẽ sẵn của vòm trời (kit/farground.js): mô hình nhỏ quá hoặc mặt cắt chưa kín khung.
LẶP:   giữa cảnh gần trùng hình với một cảnh trước đó trong tập.
"""
import argparse, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from make_film import timed_episode
from script_check import text_timeline

EMPTY, FLAT, SAME, HOLE = 0.04, 0.03, 5.0, 0.35


def render(*args):
    return subprocess.run(["node", ROOT / "engine/render.mjs", *map(str, args)], cwd=ROOT, capture_output=True, text=True, timeout=900)


def timed_path(code):
    d, out = ROOT / "episodes" / code, ROOT / "build" / code / "audit"
    out.mkdir(parents=True, exist_ok=True)
    timed, _ = timed_episode(d / "episode.json", text_timeline((d / "script.md").read_text(encoding="utf-8")), out, False)
    return "/" + str(timed.relative_to(ROOT))


def audit(code, sheet=None):
    rel = timed_path(code)
    r = render("--json", rel, "--audit", "--w", 640, "--h", 360)
    if r.returncode:
        return code, None, [("", "LỖI", (r.stderr.strip().splitlines() or ["?"])[-1])]
    shots, bad = json.loads(r.stdout.strip().splitlines()[-1]), []
    for i, s in enumerate(shots):
        hole = max(x["hole"] for x in s["at"])
        if hole > HOLE:
            bad.append((s["id"], "NỀN XA", f"{hole:.0%} khung"))
        subj, edge = s["at"][1]["subject"], s["at"][1]["edges"]
        if subj < EMPTY:
            bad.append((s["id"], "TRỐNG", f"{subj:.1%} khung"))
        elif edge < FLAT:
            bad.append((s["id"], "PHẲNG", f"nét {edge:.1%}"))
        else:
            mid = s["at"][1]["thumb"]
            for p in shots[:i]:
                diff = sum(abs(x - y) for x, y in zip(mid, p["at"][1]["thumb"])) / len(mid)
                if diff < SAME:
                    bad.append((s["id"], "LẶP", f"giống {p['id']} ({diff:.1f})"))
                    break
    (ROOT / "build" / code / "audit" / "hole.json").write_text(json.dumps({s["id"]: max(x["hole"] for x in s["at"]) for s in shots}))
    if sheet:
        r = render("--json", rel, "--sheet", (Path(sheet).resolve() / f"{code}.jpg"), "--w", 1920, "--h", 1080)
        if r.returncode:
            print(r.stderr, file=sys.stderr)
    return code, len(shots), bad


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("codes", nargs="*")
    ap.add_argument("--jobs", type=int, default=2)
    ap.add_argument("--sheet", help="thư mục ghi bảng ảnh")
    ap.add_argument("--still", help="chỉ render một khung của đoạn này, ví dụ hook~2")
    ap.add_argument("--at", type=float, default=0.5)
    ap.add_argument("--out", default="still.png")
    a = ap.parse_args()
    if a.still:
        r = render("--json", timed_path(a.codes[0]), "--shot", a.still, "--at", a.at, "--out", Path(a.out).resolve())
        sys.exit(r.stderr if r.returncode else print(a.out))
    codes = a.codes or sorted(p.name for p in (ROOT / "episodes").glob("XTN*") if "(chưa viết)" not in (p / "script.md").read_text(encoding="utf-8"))
    if a.sheet:
        Path(a.sheet).mkdir(parents=True, exist_ok=True)
    n = tot = 0
    with ThreadPoolExecutor(a.jobs) as ex:
        for code, shots, bad in ex.map(lambda c: audit(c, a.sheet), codes):
            n, tot = n + len(bad), tot + (shots or 0)
            print(f"{code}  {len(bad)}/{shots or '?'} cảnh cần sửa", flush=True)
            for sid, kind, why in bad:
                print(f"    {kind:6} {sid:14} {why}", flush=True)
    print(f"\n{n}/{tot} cảnh cần sửa trong {len(codes)} tập")
    sys.exit(1 if n else 0)
