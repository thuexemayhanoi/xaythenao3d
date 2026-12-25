"""Kiểm tra trước khi render hàng loạt: mỗi tập dựng episode.timed.json từ script.md (như make_film) rồi cho engine
dựng mọi cảnh ở đầu, giữa, cuối (không chụp ảnh). In bảng tập đạt/lỗi.

    python3 tools/check_all.py            # cả 55 tập
    python3 tools/check_all.py XTN01 XTN04
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from make_film import timed_episode  # noqa: E402
from script_check import text_timeline  # noqa: E402

NUM = re.compile(r"\d+(?:[.,]\d+)*")


def stray_numbers(d):
    """Số hiện trên hình (chữ số lớn, thẻ tiền, biểu đồ cột) mà kịch bản không nhắc: hình nói một đằng, lời nói một nẻo."""
    ep, said = json.loads((d / "episode.json").read_text(encoding="utf-8")), (d / "script.md").read_text(encoding="utf-8")
    said = set(NUM.findall(re.sub(r"\[S\d+\]", "", said)))
    texts = [f"{i.get('text', '')} {i.get('label', '')}" for p in ep.get("props", []) if p.get("type") == "bars" for i in p["items"]]
    for s in ep["shots"]:
        for o in [*s.get("overlays", []), *(o for x in s.get("parts", []) for o in x.get("overlays", []))]:
            if o["type"] in ("bignum", "money"):
                texts.append(" ".join(str(o.get(k, "")) for k in ("value", "text", "title", "sub", "note")))
    return [f"số {n} trên hình ({t.strip()[:40]}) không có trong script.md" for t in texts for n in NUM.findall(t) if n not in said]


def wrong_refs(d):
    """Thẻ tiền: số trên thẻ phải nằm ở đúng dòng nguồn "ref" trong sources.md, và lời đọc cũng phải dẫn dòng đó."""
    ep, script = json.loads((d / "episode.json").read_text(encoding="utf-8")), (d / "script.md").read_text(encoding="utf-8")
    rows = {m[1]: m[0] for m in re.finditer(r"^\| *\[?(S\d+)\]? *\|.*$", (d / "sources.md").read_text(encoding="utf-8"), re.M)}
    bad = []
    for s in ep["shots"]:
        for o in [*s.get("overlays", []), *(o for x in s.get("parts", []) for o in x.get("overlays", []))]:
            if o["type"] != "money":
                continue
            nums, refs = NUM.findall(o["value"]), o.get("ref", "").split()  # "S11" hoặc "S11 S12"
            if re.search(r"\[S\d+\]", o.get("source", "")):
                bad.append(f"thẻ tiền {o['value']}: mã [Sx] để ở \"ref\", không hiện trên hình")
            bad += [f"thẻ tiền {o['value']}: lời đọc không dẫn [{r}]" for r in refs if f"[{r}]" not in script]
            if nums and not refs:
                bad.append(f"thẻ tiền {o['value']}: thiếu \"ref\" (mã nguồn trong sources.md)")
            elif any(n not in " ".join(rows.get(r, "") for r in refs) for n in nums):
                bad.append(f"thẻ tiền {o['value']}: số không có ở dòng {' '.join(refs)} của sources.md")
    return bad


codes = sys.argv[1:] or sorted(p.name for p in (ROOT / "episodes").glob("XTN*") if "(chưa viết)" not in (p / "script.md").read_text(encoding="utf-8"))
bad = 0
for code in codes:
    d = ROOT / "episodes" / code
    out = ROOT / "build" / "check" / code
    out.mkdir(parents=True, exist_ok=True)
    try:
        timed, shots = timed_episode(d / "episode.json", text_timeline((d / "script.md").read_text(encoding="utf-8")), out, True)
        r = subprocess.run(["node", ROOT / "engine/render.mjs", "--json", "/" + str(timed.relative_to(ROOT)), "--check", "1",
                            "--w", "320", "--h", "180"], cwd=ROOT, capture_output=True, text=True, timeout=900)
        line = [l for l in r.stdout.splitlines() if l.startswith("{")]
        res = json.loads(line[-1]) if line else {"shots": 0, "errors": [(r.stderr or r.stdout)[-300:]]}
        res["errors"] += stray_numbers(d) + wrong_refs(d)
    except SystemExit as e:
        res = {"shots": 0, "errors": [str(e)]}
    except Exception as e:  # noqa: BLE001
        res = {"shots": 0, "errors": [f"{type(e).__name__}: {e}"]}
    mins = sum(s["frames"] for s in shots) / 30 / 60 if res["shots"] else 0
    print(f"{code}  {'ĐẠT ' if not res['errors'] else 'LỖI '} {res['shots']:3d} đoạn  {mins:5.1f} phút  " + " | ".join(res["errors"][:3]), flush=True)
    bad += bool(res["errors"])
print(f"\n{len(codes) - bad}/{len(codes)} tập đạt")
sys.exit(1 if bad else 0)
