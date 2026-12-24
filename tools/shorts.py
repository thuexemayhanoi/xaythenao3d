#!/usr/bin/env python3
"""Shorts dọc 9:16, dài 30–50 giây, mỗi tập một clip, dựng thẳng từ cảnh 3D của phim dài.

    python3 tools/shorts.py write XTN16     # Claude API viết lời, chọn cảnh, SEO → shorts/<Mã>/short.json (tốn tiền, ghi logs/)
    python3 tools/shorts.py voice XTN16     # đọc giọng → shorts/<Mã>/voice.opus + timeline.json
    python3 tools/shorts.py sheet XTN16     # tờ hình soi nhanh từng đoạn → build/<Mã>/short/sheet.jpg
    python3 tools/shorts.py make XTN16      # render, trộn âm, QA → renders/shorts/<Mã>_short.mp4
    python3 tools/shorts.py covers          # ảnh bìa dọc
    python3 tools/shorts.py pack            # .srt, metadata .json, danh sách shorts/index.json
Không ghi mã tập thì làm cả 55. Sửa tay short.json: "shot" là đoạn cảnh, "fit" lớn hơn thì nhìn rộng hơn.
"""
import json, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from make_film import FPS, master, music_bed, render, run, timed_episode, write_srt  # noqa: E402
from script_check import scene_lines  # noqa: E402

OUT, SIZE = ROOT / "shorts", (1080, 1920)
WORDS, SECONDS = (115, 165), (30, 50)
TEMPO, TAIL = 1.06, 0.9
MODEL = "claude-sonnet-5-5"


def plan(code):
    return json.loads((OUT / code / "short.json").read_text(encoding="utf-8"))


def flat_shots(code):
    """Các đoạn cảnh của phim dài, đúng như đã lên phim."""
    tl = json.loads((ROOT / "voice" / code / "timeline.json").read_text(encoding="utf-8"))
    work = ROOT / "build" / code / "short"
    work.mkdir(parents=True, exist_ok=True)
    p, shots = timed_episode(ROOT / "episodes" / code / "episode.json", tl, work, False)
    return json.loads(p.read_text(encoding="utf-8")), shots, tl


# ───────────── viết lời và SEO ─────────────
STR = {"type": "string"}
obj = lambda **p: {"type": "object", "additionalProperties": False, "required": list(p), "properties": p}
SCHEMA = obj(head=STR, segments={"type": "array", "items": obj(text=STR, shot=STR)},
             cover=obj(big=STR, small=STR),
             seo=obj(title=STR, altTitles={"type": "array", "items": STR}, description=STR,
                     tags={"type": "array", "items": STR}, hashtags={"type": "array", "items": STR}))

ASK = """Viết một YouTube Short tiếng Việt cho kênh Xây Thế Nào 3D, giới thiệu phim dài "{title}". Người xem lướt tới phải dừng lại, xem hết, rồi muốn đăng ký và tìm phim dài.
Ý tưởng gợi ý: {idea}. Bỏ qua nếu lời phim dài có chi tiết gây tò mò hơn. Cả Short chỉ kể MỘT ý.

LỜI ĐỌC (segments): 7–9 đoạn, mỗi đoạn một câu (nhiều nhất hai câu rất ngắn), tổng {w0}–{w1} tiếng.
- Đoạn 1: nêu ngay điều khó tin hoặc câu hỏi, dưới 14 tiếng. Không chào, không giới thiệu kênh.
- Các đoạn giữa: đẩy dần tới câu trả lời, giữ điều bất ngờ nhất tới gần cuối. Phải trả lời thật câu hỏi đã nêu, không câu khách suông.
- Đoạn cuối: một câu mời gắn với điều phim dài còn kể, có đủ các chữ "đăng ký" và "phim đầy đủ".
- Văn nói tự nhiên, câu ngắn, dễ đọc thành tiếng. Viết đơn vị như trong lời phim dài. Không dùng ngoặc, gạch ngang dài, biểu tượng.
- Chỉ dùng dữ kiện và con số có trong LỜI PHIM DÀI, giữ nguyên các chữ "khoảng", "ước tính", "theo...". Không tự tính số mới. Giả thuyết thì nói là giả thuyết. Dự án chưa xây thì nói rõ là kế hoạch.

HÌNH (shot): với mỗi đoạn chọn một mã trong DANH SÁCH CẢNH có hình khớp nhất với câu đó. Mỗi mã dùng một lần. Đoạn 1 chọn hình ấn tượng nhất. Ưu tiên cảnh thấy rõ công trình hoặc đang thi công; tránh cảnh biểu đồ, trừ khi câu nói đúng con số trong biểu đồ đó. Đoạn cuối chọn cảnh công trình hoàn chỉnh.

head: tiêu đề hiện trên hình suốt clip, 4–8 tiếng, tối đa 34 ký tự, là câu hỏi hoặc lời hé mở; bọc 1–3 tiếng quan trọng nhất trong dấu * để tô vàng.
cover: chữ ảnh bìa. big tối đa 12 ký tự (con số kèm đơn vị hoặc 1–3 từ), small tối đa 26 ký tự.
seo: title 40–70 ký tự, có từ khóa chính, gây tò mò, đúng sự thật, không hashtag, khác tiêu đề phim dài; altTitles 2 phương án; description 2–4 câu có từ khóa ngay câu đầu, không hashtag, không link, không nhắc AI; tags 12–18 thẻ; hashtags đúng 4 thẻ, thẻ đầu là #Shorts, thẻ cuối là #XâyThếNào3D.
Từ khóa chính: {keywords}

DANH SÁCH CẢNH (mã | tiến độ thi công | góc máy | chữ gắn trên hình | lời đọc lúc cảnh này hiện trong phim dài)
{shots}

MÔ TẢ HÌNH THEO TỪNG CẢNH LỚN
{pictures}

LỜI PHIM DÀI
{script}"""

numbers = lambda t: set(re.findall(r"\d[\d.,]*\d|\d", t))


def problems(d, ids, script):
    segs, text = d["segments"], " ".join(s["text"] for s in d["segments"])
    n, bad = len(text.split()), []
    if not WORDS[0] <= n <= WORDS[1]: bad.append(f"lời đọc có {n} tiếng, cần {WORDS[0]}–{WORDS[1]}")
    if not 6 <= len(segs) <= 10: bad.append(f"có {len(segs)} đoạn, cần 7–9")
    if wrong := [s["shot"] for s in segs if s["shot"] not in ids]: bad.append(f"mã cảnh không có trong danh sách: {wrong}")
    if len({s["shot"] for s in segs}) < len(segs): bad.append("có mã cảnh dùng hai lần")
    everything = json.dumps([text, d["head"], d["cover"], d["seo"]["title"], d["seo"]["altTitles"], d["seo"]["description"]], ensure_ascii=False)
    if new := numbers(everything) - numbers(script): bad.append(f"con số không có trong lời phim dài: {sorted(new)}")
    last = segs[-1]["text"].lower()
    if "đăng ký" not in last or "phim đầy đủ" not in last: bad.append('đoạn cuối thiếu "đăng ký" hoặc "phim đầy đủ"')
    if len(segs[0]["text"].split()) > 16: bad.append("đoạn 1 quá dài, cần dưới 14 tiếng")
    if len(d["head"].replace("*", "")) > 38 or d["head"].count("*") != 2: bad.append("head quá 34 ký tự hoặc không có đúng một cặp dấu *")
    if len(d["cover"]["big"]) > 13 or len(d["cover"]["small"]) > 28: bad.append("chữ ảnh bìa quá dài")
    if not 30 <= len(d["seo"]["title"]) <= 80 or "#" in d["seo"]["title"]: bad.append("title cần 40–70 ký tự, không hashtag")
    if len(d["seo"]["hashtags"]) != 4 or d["seo"]["hashtags"][0] != "#Shorts" or any(not re.fullmatch(r"#\w+", h) for h in d["seo"]["hashtags"]): bad.append("hashtags sai khuôn")
    if re.search(r"[()<>—*]|hải đăng nói|mình là", text): bad.append("lời đọc có ký tự hoặc cụm từ không cho phép")
    return bad


def write(codes):
    import anthropic
    import api_write as aw
    aw.load_env()
    client = anthropic.Anthropic()
    eps = {e["code"]: e["meta"] for e in aw.load_episodes()}
    aw.budget_check(len(codes))

    def one(code):
        ep, shots, tl = flat_shots(code)
        raw = (ROOT / "episodes" / code / "script.md").read_text(encoding="utf-8")
        script = "\n".join(l for _, ls in scene_lines(raw) for l in ls)
        rows, t = [], 0
        for s in shots:
            said = " ".join(c["text"] for c in tl["cues"] if t <= (c["start"] + c["end"]) / 2 < t + s["dur"])
            t += s["dur"]
            tags = "; ".join(str(o.get("text") or o.get("value") or o.get("caption") or "") for o in s["overlays"])
            cam = s["camera"]
            rows.append(f"{s['id']} | {s.get('progress', 'xong')} | {cam.get('view') or cam.get('preset')} | {tags} | {said[:170]}")
        pics = re.findall(r"^# Cảnh (\S+)\n// Hình: (.+)$", raw, re.M)
        m = eps[code]
        prompt = ASK.format(title=m["title"], idea=m["shortsIdea"], w0=WORDS[0] + 5, w1=WORDS[1] - 10, keywords=", ".join(m["seoKeywords"]),
                            shots="\n".join(rows), pictures="\n".join(f"{a}: {b[:260]}" for a, b in pics), script=script)
        msgs = [{"role": "user", "content": prompt}]
        for attempt in range(3):
            params = {"model": MODEL, "max_tokens": 12000, "messages": msgs,
                      "output_config": {"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}}}
            with client.messages.stream(**params) as st:
                msg = st.get_final_message()
            job = {"id": f"short-{code}", "params": params, "parts": []}
            aw.absorb(job, msg, False, "5m")
            if job.get("error"):
                return f"{code} LỖI {job['error']}"
            text = "".join(b.text for b in msg.content if b.type == "text")
            d = json.loads(text)
            bad = problems(d, {s["id"] for s in shots}, script)
            if not bad:
                break
            msgs = msgs + [{"role": "assistant", "content": msg.content}, {"role": "user", "content": "Sửa các lỗi sau rồi trả lại toàn bộ JSON:\n- " + "\n- ".join(bad)}]
        (OUT / code).mkdir(parents=True, exist_ok=True)
        (OUT / code / "short.json").write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return f"{code} {'CÒN LỖI ' + str(bad) if bad else 'ok'} | {d['head']} | " + " ".join(s["text"] for s in d["segments"])
    with ThreadPoolExecutor(8) as ex:
        for r in ex.map(one, codes):
            print(r, flush=True)


# ───────────── giọng đọc ─────────────
def voice(codes):
    from voice import VOICE, find_tool
    py = Path(os.environ.get("VIENEU_TTS_HOME", os.path.expanduser("~/.vieneu-tts"))) / "venv/bin/python"
    for code in codes:
        d, work = OUT / code, ROOT / "build" / code / "short"
        work.mkdir(parents=True, exist_ok=True)
        lines = [s["text"] for s in plan(code)["segments"]]
        if (d / "timeline.json").exists() and json.loads((d / "timeline.json").read_text(encoding="utf-8"))["lines"] == lines:
            continue
        (work / "in.txt").write_text("# short\n\n" + "\n".join(lines) + "\n", encoding="utf-8")
        r = subprocess.run([py, find_tool(), "script", work / "in.txt", "-o", work / "voice", "--voice", VOICE, "--fps", str(FPS), "--speed", str(TEMPO)],
                           stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if r.returncode not in (0, 2):
            print(f"{code} LỖI giọng: {r.stderr[-300:]}", flush=True)
            continue
        tl = json.loads((work / "voice/timeline.json").read_text(encoding="utf-8"))
        cues = [{"start": c["start"], "end": c["end"], "text": " ".join(c["text"].split())} for c in tl["captions"]]
        run(["ffmpeg", "-loglevel", "error", "-y", "-i", work / "voice/narration.wav", "-ac", "1", "-c:a", "libopus", "-b:a", "56k", "-map_metadata", "-1", d / "voice.opus"])
        (d / "timeline.json").write_text(json.dumps({"aiGenerated": True, "lines": lines, "durationSec": round((cues[-1]["end"] + TAIL) * FPS) / FPS, "cues": cues},
                                                    ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print(f"{code} {cues[-1]['end'] + TAIL:.1f}s {'QA đạt' if not r.returncode else 'QA CHƯA ĐẠT'}", flush=True)


# ───────────── dựng ─────────────
def starts(lines, cues):
    """Giây bắt đầu của từng đoạn lời: dò vị trí chữ trong phụ đề."""
    squash = lambda t: re.sub(r"\s", "", t)
    out, pos, spans = [], 0, []
    for c in cues:
        n = len(squash(c["text"]))
        spans.append((pos, pos + n, c))
        pos += n
    at = 0
    for l in lines:
        a, b, c = next(s for s in spans if s[0] <= at < s[1])
        out.append(c["start"] + (c["end"] - c["start"]) * (at - a) / (b - a))
        at += len(squash(l))
    if at != pos:
        sys.exit("phụ đề không khớp lời đọc")
    return out


def chunks(cue, limit=17):
    """Cắt một câu phụ đề thành cụm 2–4 tiếng, chia thời gian theo độ dài; không tách con số khỏi đơn vị."""
    words = re.sub(r"(\d)\s+(?=(m³|m²|m|km|cm|tấn|tỷ|triệu|nghìn|năm|ngày|giây|phút|giờ|người|%|USD|km/h)\b)", "\\1\u00a0", cue["text"]).split(" ")
    out = [[]]
    for w in words:
        if out[-1] and len(" ".join(out[-1] + [w])) > limit:
            out.append([])
        out[-1].append(w)
        if w[-1] in ".?!,;:":
            out.append([])
    texts = [" ".join(g) for g in out if g]
    k = 1
    while k < len(texts):  # tiếng lẻ cuối câu nhập vào cụm trước
        if len(texts[k]) < 5 and len(texts[k - 1]) + len(texts[k]) < limit + 5:
            texts[k - 1] += " " + texts.pop(k)
        else:
            k += 1
    total, t, res = sum(len(x) + 1 for x in texts), cue["start"], []
    for x in texts:
        e = t + (cue["end"] - cue["start"]) * (len(x) + 1) / total
        res.append((t, e, x.rstrip(".,;:")))
        t = e
    return res


def build(code):
    d, (ep, shots, _) = plan(code), flat_shots(code)
    tl = json.loads((OUT / code / "timeline.json").read_text(encoding="utf-8"))
    by, segs, cues = {s["id"]: s for s in shots}, d["segments"], tl["cues"]
    at = starts([s["text"] for s in segs], cues)
    cuts = [0] + [round((t - 0.08) * FPS) for t in at[1:]] + [round(tl["durationSec"] * FPS)]
    caps = [c for q in cues for c in chunks(q)]
    ep["shots"] = []
    for k, s in enumerate(segs):
        a, b = cuts[k] / FPS, cuts[k + 1] / FPS
        src = by[s["shot"]]
        shot = {x: y for x, y in src.items() if x not in ("overlays", "dur", "frames")}
        shot |= {"id": f"s{k + 1}", "dur": b - a, "frames": cuts[k + 1] - cuts[k], "fit": s.get("fit", 1.6)}
        if "at" in s:  # đứng yên hoặc đổi tiến độ thi công khi cần
            shot["progress"] = s["at"]
        shot["camera"] = {**shot["camera"], **s.get("camera", {})}
        ov = [{"type": "shortHead", "text": d["head"], "fade": 0.01}]
        ov += [{"type": "shortCap", "text": x, "from": max(-1, u - a), "to": v - a, "fade": 0.01} for u, v, x in caps if u < b and v > a]
        if k == len(segs) - 1:
            ov.append({"type": "shortEnd", "text": "Xem phim đầy đủ trên kênh", "from": 0.3, "fade": 0.25})
        shot["overlays"] = ov
        ep["shots"].append(shot)
    p = ROOT / "build" / code / "short" / "short.timed.json"
    p.write_text(json.dumps(ep, ensure_ascii=False, indent=1), encoding="utf-8")
    return p, ep["shots"], tl


def sheet(codes):
    """Mỗi đoạn hai khung (20% và 80%), ghép thành một hàng."""
    from PIL import Image

    def one(code):
        p, shots, _ = build(code)
        work = p.parent / "sheet"
        subprocess.run(["rm", "-rf", work])
        ids = ",".join(f"{s['id']}@{u}" for s in shots for u in ("0.2", "0.8"))
        r = subprocess.run(["node", ROOT / "engine/render.mjs", "--json", "/" + str(p.relative_to(ROOT)), "--stills", ids, "--w", "1080", "--h", "1920", "--outdir", work], capture_output=True, text=True)
        if r.returncode:
            return f"{code} LỖI {r.stderr[-300:]}"
        im = Image.new("RGB", (216 * len(shots), 768))
        for k, s in enumerate(shots):
            for i, u in enumerate(("0.2", "0.8")):
                im.paste(Image.open(work / f"{s['id']}_{u}.jpg").resize((216, 384)), (216 * k, 384 * i))
        im.save(p.parent / "sheet.jpg", quality=88)
        return f"{code} {p.parent / 'sheet.jpg'}"
    with ThreadPoolExecutor(4) as ex:
        for r in ex.map(one, codes):
            print(r, flush=True)


def covers(codes):
    """Ảnh bìa dọc shorts/<Mã>/<Mã>_short_cover.jpg, từ cảnh đầu (hoặc cover.shot)."""
    def one(code):
        p, shots, _ = build(code)
        c, ep = plan(code)["cover"], json.loads(p.read_text(encoding="utf-8"))
        shot = next(x for x in ep["shots"] if x["id"] == c.get("shot", "s1"))
        ep["shots"] = [{**shot, "overlays": [{"type": "shortCover", "big": c["big"], "small": c["small"], "fade": 0.01}]}]
        q = p.parent / "cover.json"
        q.write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
        run(["node", ROOT / "engine/render.mjs", "--json", "/" + str(q.relative_to(ROOT)), "--shot", shot["id"], "--at", c.get("at", 0.5),
             "--w", SIZE[0], "--h", SIZE[1], "--out", OUT / code / f"{code}_short_cover.jpg"], cwd=ROOT, stdout=subprocess.DEVNULL)
        return code
    with ThreadPoolExecutor(4) as ex:
        print(len(list(ex.map(one, codes))), "ảnh bìa")


def pack(codes):
    import api_write as aw
    from seo_pack import TAGS_MAX, tag_cost
    index = []
    for e in aw.load_episodes():
        code, m = e["code"], e["meta"]
        d, s = OUT / code, plan(code)
        tl = json.loads((d / "timeline.json").read_text(encoding="utf-8"))
        full = json.loads((ROOT / "youtube" / code / f"{code}.json").read_text(encoding="utf-8"))
        write_srt(tl["cues"], d / f"{code}_short.srt")
        seo, tags = s["seo"], list(dict.fromkeys(m["seoKeywords"] + s["seo"]["tags"]))
        while tag_cost(tags) > TAGS_MAX:
            tags.pop()
        long_title = full["youtube"]["snippet"]["title"]
        note = "Hình là mô phỏng 3D minh họa. Giọng thuyết minh được tạo bằng AI; lời dẫn được soạn với sự hỗ trợ của AI."
        desc = "\n\n".join([seo["description"], f"▶ Xem phim đầy đủ trên kênh Xây Thế Nào 3D: {long_title}\nĐăng ký kênh để không lỡ tập mới.", note, " ".join(seo["hashtags"])])
        item = {"code": code, "number": int(code[3:]), "subject": m["name"], "group": m["group"], "durationSeconds": round(tl["durationSec"], 1),
                "files": {"video": f"{code}_short.mp4", "subtitle": f"{code}_short.srt", "cover": f"{code}_short_cover.jpg"},
                "relatedVideo": {"code": code, "title": long_title}, "altTitles": seo["altTitles"], "keywords": m["seoKeywords"], "hashtags": seo["hashtags"],
                "narration": tl["lines"],
                "youtube": {"snippet": {"title": seo["title"], "description": desc, "tags": tags, "categoryId": "27", "defaultLanguage": "vi", "defaultAudioLanguage": "vi"},
                            "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True, "embeddable": True, "license": "youtube"}}}
        (d / f"{code}_short.json").write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        index.append({k: item[k] for k in ("code", "durationSeconds", "files")} | {"title": seo["title"], "relatedVideo": long_title})
        bad = [x for x, ok in (("tiêu đề", len(seo["title"]) <= 100), ("mô tả", len(desc.encode()) <= 5000 and not re.search(r"[<>]", desc)),
                               ("thời lượng", SECONDS[0] <= tl["durationSec"] <= SECONDS[1]), ("ảnh bìa", (d / f"{code}_short_cover.jpg").exists()),
                               ("lời và giọng khác nhau", tl["lines"] == [g["text"] for g in s["segments"]])) if not ok]
        if bad:
            print(code, "CHƯA ĐẠT:", ", ".join(bad), round(tl["durationSec"], 1))
    if len({x["title"] for x in index}) < len(index):
        print("có tiêu đề trùng")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(index), "Short")


def make(codes):
    bad = 0
    for code in codes:
        p, shots, tl = build(code)
        work, total = p.parent, sum(s["frames"] for s in shots) / FPS
        final = ROOT / "renders/shorts" / f"{code}_short.mp4"
        final.parent.mkdir(parents=True, exist_ok=True)
        video = render(p, shots, work, os.cpu_count() or 4, size=SIZE)
        bed = music_bed(ROOT / "assets/music/orchestral_wonder.ogg", shots, work, total)
        master(video, bed, OUT / code / "voice.opus", "-9", work, final)
        ok = qa(code, final, total)
        bad += not (ok and light(code, final, total))
    sys.exit(1 if bad else 0)


def light(code, final, total):
    """Bản nhẹ dưới 7 MB (giới hạn tải lên Drive qua kết nối), cùng độ phân giải; đo SSIM với bản gốc."""
    small = final.with_name(f"{code}_short_drive.mp4")
    v = ["-c:v", "libx264", "-preset", "slow", "-b:v", f"{int(6.35e6 * 8 / total / 1000 - 128)}k", "-maxrate", "5000k", "-bufsize", "8000k", "-pix_fmt", "yuv420p", "-passlogfile", final.with_suffix("")]
    run(["ffmpeg", "-v", "error", "-y", "-i", final, *v, "-pass", "1", "-an", "-f", "null", "-"])
    run(["ffmpeg", "-v", "error", "-y", "-i", final, *v, "-pass", "2", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", small])
    for f in final.parent.glob(f"{code}_short*.log*"):
        f.unlink()
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", small, "-i", final, "-lavfi", "[0:v][1:v]ssim", "-f", "null", "-"], capture_output=True, text=True).stderr
    ssim, mb = float(re.findall(r"All:([\d.]+)", e)[-1]), small.stat().st_size / 1e6
    ok = ssim >= 0.96 and mb < 6.9
    line = f"{code} bản Drive {'ĐẠT' if ok else 'CHƯA ĐẠT'} | SSIM {ssim:.3f} | {mb:.2f} MB"
    with open(final.parent / f"{code}_qa.txt", "a", encoding="utf-8") as f:
        f.write(line + "\n")
    print(line, flush=True)
    return ok


def qa(code, final, total):
    pr = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", final]))
    v, dur = next(s for s in pr["streams"] if s["codec_type"] == "video"), float(pr["format"]["duration"])
    e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", final, "-vf", "blackdetect=d=0.2", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    lufs, peak = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1])
    err = [n for n, ok in ((f"khung {v['width']}x{v['height']}", (v["width"], v["height"]) == SIZE), (f"{v['r_frame_rate']} fps", v["r_frame_rate"] == "30/1"),
                           (f"dài {dur:.1f}s", SECONDS[0] <= dur <= SECONDS[1]), (f"lệch lời {dur - total:.2f}s", abs(dur - total) < 0.15),
                           (f"{lufs} LUFS", abs(lufs + 14) <= 1), (f"đỉnh {peak} dB", peak <= -0.9), ("khung đen", "black_start" not in e)) if not ok]
    line = f"{code} {'CHƯA ĐẠT: ' + ', '.join(err) if err else 'ĐẠT'} | {dur:.1f}s | {lufs} LUFS | {final.stat().st_size / 1e6:.1f} MB"
    (final.parent / f"{code}_qa.txt").write_text(line + "\n", encoding="utf-8")
    print(line, flush=True)
    return not err


if __name__ == "__main__":
    globals()[sys.argv[1]](sys.argv[2:] or [f"XTN{i:02d}" for i in range(1, 56)])
