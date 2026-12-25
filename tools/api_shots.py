#!/usr/bin/env python3
"""Kịch bản → danh sách cảnh 3D (shots trong episode.json) qua Claude API, để render hàng loạt không phải dựng tay.

    python3 tools/api_shots.py --ep XTN01 --dry-run
    python3 tools/api_shots.py --ep XTN01 --sheet        # gọi 1 tập, kiểm tra, ghi episode.json, ảnh duyệt
    python3 tools/api_shots.py --all                     # mọi tập đã có script.md và mô hình 3D, qua Batches

Mỗi tập: đọc script.md (mỗi "# Cảnh" có dòng "// Hình:"), hỏi engine công trình có những giai đoạn, góc máy, đạo cụ nào
(node engine/render.mjs --info), gửi cho model; model chỉ được chọn trong các thứ đó. Kết quả được kiểm tra
(id cảnh, giai đoạn, góc máy, đạo cụ, loại chữ trên hình, mốc thời gian, con số trên hình có trong lời dẫn), sai thì gửi
lại sửa một lượt. Đạt thì ghi "shots" vào episode.json (giữ nguyên phần còn lại), Excel Trạng thái → "Đang dựng".
"""
import argparse, json, os, re, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import api_write as aw  # noqa: E402
from script_check import TAG, scene_lines, text_timeline  # noqa: E402

ROOT = aw.ROOT
MAX_TOKENS = 32000
PRESETS = {"orbit", "dolly", "zoomDetail", "sectionCut"}
OVERLAYS = {"title": ["text"], "money": ["label", "value"], "map": ["country"], "timeline": ["start", "end"],
            "label": ["at", "text"], "bignum": ["value", "text"], "disclaimer": []}
DIGITS = re.compile(r"\d[\d.,]*")

GUIDE = """Bạn là đạo diễn hình ảnh của kênh YouTube "Xây Thế Nào 3D": phim mô phỏng 3D giải thích cách xây siêu công trình,
hình kiểu Jared Owen (mô hình sạch, màu tươi, mặt cắt, máy quay bay quanh công trình đang mọc lên).
Phim không có giọng đọc: lời dẫn hiện thành chữ ở đáy khung hình. Bạn chọn hình 3D cho từng cảnh của kịch bản.

BẠN NHẬN: kịch bản (mỗi "# Cảnh <id>" có dòng "// Hình:" mô tả hình mong muốn và lời dẫn), thời lượng từng cảnh (giây),
và những gì mô hình 3D của tập có: giai đoạn thi công (stages), góc máy đặt sẵn (views), đạo cụ (props).
Chỉ dùng đúng các tên đó. Không bịa giai đoạn, góc máy hay đạo cụ.

BẠN TRẢ: một file shots.json là mảng JSON, mỗi phần tử một cảnh, đúng thứ tự và đúng id cảnh của kịch bản:
{"id": "<id cảnh>", "parts": [<1–4 đoạn hình>]}
Một cảnh dài nên chia 2–4 đoạn hình (mỗi đoạn 6–15 giây) để hình đổi nhịp; cảnh ngắn dưới 12 giây một đoạn là đủ.
Mỗi đoạn hình:
{
  "weight": 1,                         // tỉ lệ thời lượng trong cảnh (các đoạn chia thời lượng cảnh theo weight)
  "progress": "<stage id>" | [a, b] | ["<stage id>", "<stage id>:end"],   // tiến độ thi công chạy từ a đến b (0–1)
  "camera": {"view": "<tên view>", ...ghi đè tuỳ chọn},  // ghi đè được: sweep, startDeg, radius, height, heightEnd, radiusEnd, fov
  "hide": ["<prop id>"],               // tuỳ chọn, ẩn đạo cụ che hình
  "overlays": [ ... ]                  // tuỳ chọn, chữ/số trên hình
}
Mặt cắt: dùng view "cut" (nếu có) hoặc preset sectionCut. Thay vì view, có thể dùng camera {"preset": "zoomDetail", "target": "<prop id>:<số>" | "frontier", "dir": [x,y,z], "fromDist": 80, "toDist": 30}
khi cần bám theo một đạo cụ có anchor (props có "anchor": true) hoặc điểm đang thi công ("frontier").

CHỮ TRÊN HÌNH (overlays), mốc "from"/"to" tính bằng giây trong ĐOẠN hình đó:
- {"type":"title","kicker":"Xây Thế Nào 3D","text":"<tiêu đề video>","from":s}  chỉ ở cảnh hook và outro
- {"type":"bignum","value":"2,3 triệu","text":"khối đá","from":s,"to":s}  một con số lớn giữa khung, giữ 3–6 giây
- {"type":"money","label":"Góc tiền bạc","value":"...","note":"...","source":"<tên nguồn> [Sx]","from":s}  ở cảnh money
- {"type":"map","country":"<tên nước tiếng Việt>","marker":{"name":"...","lon":..,"lat":..},"caption":"...","sub":"...","from":s}
- {"type":"timeline","start":năm,"end":năm,"valueFrom":x,"valueTo":y,"nowFormat":"Năm {v}","marks":[{"at":năm,"label":"..."}],"from":s}
- {"type":"label","at":"<prop id>:<số>" | [x,y,z],"text":"...","sub":"...","from":s}  nhãn chỉ vào một chi tiết 3D
Quy tắc chữ: mỗi con số trên hình phải có trong lời dẫn của chính cảnh đó (viết y như lời dẫn). Không đặt quá 2 lớp chữ cùng lúc.
Nhãn "Mô phỏng minh họa" và lời dẫn ở đáy khung do máy tự thêm, đừng thêm.

NHỊP HÌNH: đổi view giữa các đoạn liền nhau; hook mở bằng toàn cảnh đẹp nhất (thường là công trình xong, progress [1,1]);
thân bài đi theo tiến độ thi công tăng dần như kịch bản kể; có ít nhất một đoạn mặt cắt; outro lùi máy ra xa.
Máy quay chậm: sweep khoảng 1 độ mỗi giây của đoạn, tối đa 60.

Trả kết quả giữa hai dòng đánh dấu, không bọc trong ```:
<<<FILE shots.json>>>
[...]
<<<END>>>"""


def info(code):
    r = subprocess.run(["node", ROOT / "engine/render.mjs", "--ep", code, "--info"], cwd=ROOT, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(r.stderr.strip()[-400:])
    return json.loads(r.stdout.strip().splitlines()[-1])


def prompt(e, inf, script):
    tl = text_timeline(script)
    durs = "\n".join(f"- {s['id']}: {s['end'] - s['start']:.0f} giây" for s in tl["scenes"])
    m = e["meta"]
    return (f"TẬP {m['code']} · {m['name']} ({m['country']}) · nhóm {m['group']}\nTiêu đề video: {m['title']}\n\n"
            f"MÔ HÌNH 3D CỦA TẬP\nbuilding: {json.dumps(e['ep'].get('building'), ensure_ascii=False)}\n"
            f"stages: {json.dumps(inf['stages'], ensure_ascii=False)}\nviews: {json.dumps(inf['views'])}\n"
            f"props: {json.dumps(inf['props'])}\n\nTHỜI LƯỢNG TỪNG CẢNH\n{durs}\n\nKỊCH BẢN\n{TAG.sub('', script)}\n\n"
            "Viết shots.json cho tập này.")


def request(model, text, ttl):
    return {"model": model, "max_tokens": MAX_TOKENS, "output_config": {"effort": "medium"},
            "system": [{"type": "text", "text": GUIDE, "cache_control": {"type": "ephemeral", "ttl": ttl}}],
            "messages": [{"role": "user", "content": text}]}


def check(shots, script, inf):
    """Every name must exist in the model's world; every number on screen must be in that scene's narration."""
    errs = []
    want = [sid for sid, _ in scene_lines(script)]
    narration = {sid: " ".join(ls) for sid, ls in scene_lines(script)}
    if not isinstance(shots, list):
        return ["shots.json phải là một mảng"]
    got = [s.get("id") for s in shots]
    if got != want:
        errs.append(f"id cảnh phải đúng thứ tự kịch bản {want}, đang là {got}")
    stages = {s["id"] for s in inf["stages"]}
    props = {p["id"] for p in inf["props"]}
    anchors = {p["id"] for p in inf["props"] if p["anchor"]}

    def stage_ok(x):
        return isinstance(x, (int, float)) and 0 <= x <= 1 or isinstance(x, str) and x.removesuffix(":end") in stages

    def anchor_ok(x):
        return x == "frontier" or isinstance(x, list) and len(x) == 3 or isinstance(x, str) and x.split(":")[0] in anchors

    for s in shots:
        sid = s.get("id")
        parts = s.get("parts") or []
        if not 1 <= len(parts) <= 4:
            errs.append(f"{sid}: cần 1–4 đoạn hình trong 'parts'")
        nums = {n.rstrip(".,") for n in DIGITS.findall(narration.get(sid, ""))}
        for k, p in enumerate(parts, 1):
            w = f"{sid} đoạn {k}"
            pr = p.get("progress", [1, 1])
            if not (stage_ok(pr) if not isinstance(pr, list) else len(pr) == 2 and all(map(stage_ok, pr))):
                errs.append(f"{w}: progress {pr} không hợp lệ (stage có: {sorted(stages)})")
            cam = p.get("camera") or {}
            if "view" in cam and cam["view"] not in inf["views"]:
                errs.append(f"{w}: view '{cam['view']}' không có (có: {inf['views']})")
            if "view" not in cam and cam.get("preset") not in PRESETS:
                errs.append(f"{w}: camera cần 'view' hoặc 'preset' trong {sorted(PRESETS)}")
            for key in ("target", "center"):
                if isinstance(cam.get(key), str) and not anchor_ok(cam[key]):
                    errs.append(f"{w}: camera.{key} '{cam[key]}' không phải đạo cụ có anchor ({sorted(anchors)}) hay 'frontier'")
            bad = [h for h in p.get("hide", []) if h not in props]
            if bad:
                errs.append(f"{w}: hide có đạo cụ không tồn tại {bad}")
            for o in p.get("overlays", []):
                t = o.get("type")
                if t not in OVERLAYS:
                    errs.append(f"{w}: loại chữ '{t}' không có (có: {sorted(OVERLAYS)})")
                    continue
                miss = [f for f in OVERLAYS[t] if f not in o]
                if miss:
                    errs.append(f"{w}: {t} thiếu {miss}")
                if t == "label" and not anchor_ok(o.get("at")):
                    errs.append(f"{w}: label.at '{o.get('at')}' không hợp lệ")
                shown = " ".join(str(o.get(f, "")) for f in ("value", "text", "note") if t in ("bignum", "money"))
                for n in DIGITS.findall(shown):
                    if n.rstrip(".,") not in nums:
                        errs.append(f"{w}: số '{n}' trên hình không có trong lời dẫn của cảnh {sid}")
    return errs


def to_episode_shots(shots):
    """parts → shot with 'parts' that make_film splits by weight; single part flattens to a plain shot."""
    out = []
    for s in shots:
        parts = s["parts"]
        out.append({"id": s["id"], **parts[0]} if len(parts) == 1 else {"id": s["id"], "parts": parts})
    return out


def sheet(code, ep_path, out_jpg):
    """One frame per part at the middle of its time, tiled for a quick look."""
    from make_film import timed_episode  # noqa: E402
    script = (ROOT / "episodes" / code / "script.md").read_text(encoding="utf-8")
    tmp = ROOT / "build" / code / "sheet"
    tmp.mkdir(parents=True, exist_ok=True)
    timed, shots = timed_episode(ep_path, text_timeline(script), tmp, False)
    rel = "/" + str(timed.relative_to(ROOT))
    frames = []
    for i, s in enumerate(shots):
        f = tmp / f"{i:03d}.jpg"
        subprocess.run(["node", ROOT / "engine/render.mjs", "--json", rel, "--shot", s["id"], "--at", "0.5", "--out", f],
                       cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
        frames.append(f)
    cols, n = 6, len(frames)
    inputs = sum((["-i", str(f)] for f in frames), [])
    fc = "".join(f"[{i}]scale=480:270[s{i}];" for i in range(n)) + "".join(f"[s{i}]" for i in range(n))
    fc += f"xstack=inputs={n}:fill=black:layout=" + "|".join(f"{(i % cols) * 480}_{(i // cols) * 270}" for i in range(n))
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", fc, "-q:v", "3", str(out_jpg)], check=True)
    return out_jpg


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--ep", help="mã tập, nhiều mã cách nhau dấu phẩy")
    g.add_argument("--priority")
    g.add_argument("--all", action="store_true")
    ap.add_argument("--model", default=aw.DEFAULT_MODEL)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--batch", action="store_true")
    ap.add_argument("--sheet", action="store_true", help="render ảnh duyệt previews/shots/<Mã>.jpg")
    ap.add_argument("--no-commit", action="store_true")
    a = ap.parse_args()

    aw.load_env()
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("Thiếu ANTHROPIC_API_KEY (.env ở gốc repo).")
    import anthropic
    client = anthropic.Anthropic(max_retries=4, timeout=1800)

    eps, jobs = aw.load_episodes(codes=a.ep.split(",") if a.ep else None, priority=a.priority), []
    batch = a.batch or len(eps) > 1
    ttl = "1h" if batch else "5m"
    for e in eps:
        script = (e["dir"] / "script.md").read_text(encoding="utf-8")
        if e["meta"].get("status") != "Kịch bản" and not a.ep:  # chỉ tập có kịch bản đã đạt, chưa lên cảnh
            aw.log(f"{e['code']}: bỏ qua (Trạng thái: {e['meta'].get('status') or 'trống'})")
            continue
        if "(chưa viết)" in script or not e["ep"].get("building"):
            aw.log(f"{e['code']}: bỏ qua ({'chưa có kịch bản' if '(chưa viết)' in script else 'chưa có mô hình 3D'})")
            continue
        try:
            inf = info(e["code"])
        except RuntimeError as ex:
            aw.log(f"{e['code']}: engine không dựng được mô hình, bỏ qua: {ex}")
            continue
        jobs.append({"id": f"{e['code']}-shots", "e": e, "script": script, "inf": inf, "parts": [],
                     "params": request(a.model, prompt(e, inf, script), ttl)})
    if not jobs:
        sys.exit("Không có tập nào đủ điều kiện (cần script.md và building trong episode.json).")

    if a.dry_run:
        pin, pout, pread = aw.PRICES.get(a.model, aw.PRICES[aw.DEFAULT_MODEL])
        tin = sum(client.messages.count_tokens(model=j["params"]["model"], system=j["params"]["system"],
                                               messages=j["params"]["messages"]).input_tokens for j in jobs)
        out = len(jobs) * 14000  # ~8k JSON + thinking at medium effort, plus a fix round for some
        usd = (tin * pin * 1.3 + out * pout) / 1e6 * (0.5 if batch else 1)
        print(f"ƯỚC TÍNH {len(jobs)} tập, {a.model}{' qua Batches' if batch else ''}: vào ≈ {tin / 1e3:.0f}k token, "
              f"ra ≈ {out / 1e3:.0f}k → ≈ ${usd:.2f} (≈ ${usd / len(jobs):.2f}/tập)")
        return

    def chk(j, files):
        if j.get("error") or "shots.json" not in files:
            return [j.get("error") or "không thấy khối <<<FILE shots.json>>>"], [], None
        try:
            shots = json.loads(files["shots.json"])
        except json.JSONDecodeError as ex:
            return [f"shots.json không phải JSON hợp lệ: {ex}"], [], None
        return check(shots, j["script"], j["inf"]), [], shots

    aw.with_fix(client, jobs, aw.run_batch if batch else aw.run_direct, ttl, chk, ["shots.json"])
    passed, total = [], 0.0
    for j in jobs:
        aw.save_raw(j)
        errs, _, shots = j["result"]
        code, total = j["e"]["code"], total + j.get("usd", 0)
        if errs:
            aw.log(f"{code}: CHƯA ĐẠT ({len(errs)} lỗi), xem build/api/{j['id']}.md\n  - " + "\n  - ".join(errs[:15]))
            continue
        p = j["e"]["dir"] / "episode.json"
        ep = json.loads(p.read_text(encoding="utf-8"))
        new = to_episode_shots(shots)  # old shots with other ids (e.g. the 60-second test) are kept
        ep["shots"] = new + [o for o in ep.get("shots", []) if o["id"] not in {n["id"] for n in new}]
        p.write_text(json.dumps(ep, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        passed.append(code)
        aw.log(f"{code}: ĐẠT, {len(shots)} cảnh, {sum(len(s['parts']) for s in shots)} đoạn hình, ${j.get('usd', 0):.3f}")
        if a.sheet:
            out = ROOT / "previews" / "shots" / f"{code}.jpg"
            out.parent.mkdir(parents=True, exist_ok=True)
            aw.log(f"{code}: ảnh duyệt {sheet(code, p, out).relative_to(ROOT)}")
    aw.log(f"tổng chi phí ${total:.3f}; đạt {len(passed)}/{len(jobs)}")
    if passed:
        aw.set_status(passed, "Đang dựng")
        if not a.no_commit:
            paths = [str(ROOT / "episodes" / c / "episode.json") for c in passed] + [str(aw.XLSX), str(aw.XLSX2), str(aw.LOG)]
            paths += [str(ROOT / "previews/shots" / f"{c}.jpg") for c in passed if (ROOT / "previews/shots" / f"{c}.jpg").exists()]
            subprocess.run(["git", "add", "--"] + paths, cwd=ROOT, check=True)
            subprocess.run(["git", "commit", "-q", "-m", f"Cảnh 3D qua Claude API ({a.model}): {', '.join(passed)}\n\n"
                            "Viết bằng tools/api_shots.py từ script.md, đã qua kiểm tra tên giai đoạn/góc máy/đạo cụ.\n"],
                           cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
