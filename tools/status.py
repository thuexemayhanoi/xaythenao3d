#!/usr/bin/env python3
"""Tiến độ cả 55 tập và hàng đợi render.

    python3 tools/status.py                 # bảng: kịch bản / mô hình 3D / cảnh 3D / đã render
    python3 tools/status.py --queue 10      # đưa 10 tập đủ điều kiện vào render-queue.txt (push lên main là GitHub Actions render)

Một tập "sẵn sàng render" khi: script.md đã viết, episode.json có building, và mọi "# Cảnh" của kịch bản có shot.
"""
import argparse, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from script_check import check_sources, scene_lines, text_timeline  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent


def state(d):
    ep = json.loads((d / "episode.json").read_text(encoding="utf-8"))
    script = (d / "script.md").read_text(encoding="utf-8")
    written = "(chưa viết)" not in script
    scenes = [s for s, _ in scene_lines(script)] if written else []
    shots = {s["id"] for s in ep.get("shots", [])}
    missing = [s for s in scenes if s not in shots]
    return {
        "code": d.name, "name": ep["meta"]["name"], "status": ep["meta"].get("status", ""),
        "script": written, "minutes": round(text_timeline(script)["durationSec"] / 60, 1) if written else 0,
        "sources_ok": written and not check_sources(script, (d / "sources.md").read_text(encoding="utf-8")),
        "model": ep.get("building", {}).get("builder") if ep.get("building") else None,
        "shots": bool(scenes) and not missing, "rendered": (ROOT / "renders" / d.name / f"{d.name}.mp4").exists(),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--queue", type=int, help="đưa N tập sẵn sàng (chưa render) vào render-queue.txt")
    a = ap.parse_args()
    rows = [state(d) for d in sorted((ROOT / "episodes").glob("XTN*"))]
    ok = lambda b: "✓" if b else "·"
    print(f"{'Mã':6} {'Kịch bản':9} {'Nguồn':6} {'Mô hình':12} {'Cảnh 3D':8} {'Render':7} Công trình")
    for r in rows:
        script = f"✓ {r['minutes']}′" if r["script"] else "·"
        print(f"{r['code']:6} {script:9} {ok(r['sources_ok']):6} {r['model'] or '·':12} {ok(r['shots']):8} {ok(r['rendered']):7} {r['name']}")
    n = len(rows)
    print(f"\nKịch bản {sum(r['script'] for r in rows)}/{n} · mô hình 3D {sum(bool(r['model']) for r in rows)}/{n} · "
          f"cảnh 3D {sum(r['shots'] for r in rows)}/{n} · đã render {sum(r['rendered'] for r in rows)}/{n}")
    if a.queue:
        ready = [r["code"] for r in rows if r["script"] and r["sources_ok"] and r["model"] and r["shots"] and not r["rendered"]][:a.queue]
        q = ROOT / "render-queue.txt"
        q.write_text("# Mỗi dòng một mã tập cần render (push file này lên là GitHub Actions render). Tối đa 20 tập mỗi lần.\n"
                     + "".join(c + "\n" for c in ready), encoding="utf-8")
        print(f"render-queue.txt: {', '.join(ready) or '(không có tập nào sẵn sàng)'} → commit + push để render.")


if __name__ == "__main__":
    main()
