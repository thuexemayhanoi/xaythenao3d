#!/usr/bin/env python3
"""Một lệnh: kịch bản → căn thời gian cảnh → render 1080p30 theo khúc → nhạc/SFX → phụ đề → thumbnail → QA → MP4.

    python3 tools/make_film.py --ep XTN01 --out renders/XTN01/XTN01.mp4
    python3 tools/make_film.py --ep XTN01 --out renders/XTN01/XTN01.mp4 --voice-dir thu_am/XTN01   # giọng người thật

Có voice/<Mã>/ (tools/voice.py, giọng Hải Đăng) thì dùng giọng đó: cảnh dài theo giọng, lời dẫn ra .srt.
Chưa có giọng thì lời dẫn hiện thành chữ trên hình, mỗi câu đủ lâu để đọc (tools/script_check.py).
--voice-dir: thư mục có <id cảnh>.wav/.mp3/.m4a do người thật thu, mỗi cảnh một file; cảnh dài theo file thu,
lời dẫn khi đó chỉ ra .srt (thêm --burn-captions nếu muốn vẫn hiện chữ).
Kịch bản: "# Cảnh <id>" mở cảnh, <id> là id shot trong episode.json; [Sx] là mã nguồn trong sources.md.
Chạy lại cùng lệnh thì chỉ làm phần còn thiếu (khúc video đã render được giữ lại).
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from script_check import FPS, check_sources, scene_lines, split_caption, text_timeline  # noqa: E402
from voice import stale  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CHUNK = 120   # frames per render job
VOICE_LEAD, VOICE_TAIL = 0.4, 0.8  # silence around each recorded scene


def run(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], check=True, **kw)


def log(msg):
    print(f"[make_film] {msg}", flush=True)


def probe_dur(f):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)]))


def voice_timeline(text, vdir, out):
    """Human recording, one file per scene: scene length follows the recording; captions spread by length."""
    scenes, cues, t, parts = [], [], 0.0, []
    for sid, lines in scene_lines(text):
        f = next((vdir / f"{sid}{x}" for x in (".wav", ".mp3", ".m4a", ".flac") if (vdir / f"{sid}{x}").exists()), None)
        if not f:
            sys.exit(f"[make_film] thiếu file thu âm cho cảnh '{sid}' trong {vdir}")
        d = probe_dur(f)
        end = round((t + VOICE_LEAD + d + VOICE_TAIL) * FPS) / FPS
        pieces = [p for l in lines for p in split_caption(l)]
        total_chars, c = sum(len(p) for p in pieces) or 1, t + VOICE_LEAD
        for p in pieces:
            dd = d * len(p) / total_chars
            cues.append({"scene": sid, "start": round(c, 3), "end": round(c + dd, 3), "text": p})
            c += dd
        seg = out / f"voice_{len(parts):02d}.wav"
        run(["ffmpeg", "-loglevel", "error", "-y", "-i", f, "-af",
             f"aformat=sample_rates=48000:channel_layouts=stereo,adelay={int(VOICE_LEAD * 1000)}:all=1,apad=whole_dur={end - t:.4f},"
             f"atrim=0:{end - t:.4f}", seg])
        parts.append(seg)
        scenes.append({"id": sid, "start": t, "end": end})
        t = end
    lst = out / "voice.txt"
    lst.write_text("".join(f"file '{p.resolve()}'\n" for p in parts))
    narr = out / "narration.wav"
    run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "pcm_s16le", narr])
    return {"scenes": scenes, "cues": cues, "durationSec": t}, narr


def number_time(text, cues, a, b):
    """Lúc con số đầu tiên trong text được đọc, trong khoảng [a, b); None nếu đoạn này không đọc số đó."""
    m = re.search(r"\d[\d.,]*\d|\d", text)
    pat = m and re.compile(r"(?<![\d.,])" + re.escape(m.group()) + r"(?!\d|[.,]\d)")
    for c in cues:
        hit = pat and pat.search(c["text"])
        if hit:  # vị trí chữ trong câu ≈ vị trí trong thời gian
            t = c["start"] + (c["end"] - c["start"]) * hit.start() / len(c["text"])
            if a <= t < b:
                return t
    return None


def say_time(snippet, cues):
    """Khoảng nghỉ ngay trước câu có snippet (câu có thể bị chia qua hai dòng phụ đề)."""
    text, starts = "", []
    for c in cues:
        starts.append(len(text))
        text += c["text"] + " "
    i = text.find(snippet)
    if i < 0:
        return None
    k = max(j for j, s0 in enumerate(starts) if s0 <= i)
    if i - starts[k] > 2:  # câu bắt đầu giữa dòng phụ đề
        return cues[k]["start"] + (cues[k]["end"] - cues[k]["start"]) * (i - starts[k]) / len(cues[k]["text"])
    return (cues[k - 1]["end"] + cues[k]["start"]) / 2 if k else cues[k]["start"]


def timed_episode(ep_path, tl, out, burn):
    """One shot per scene, as long as the scene. A shot with "parts" is split by weight, each cut moved to the nearest
    gap between captions so no line is cut in half. Captions become 'caption' overlays when burned in."""
    ep = json.loads(ep_path.read_text(encoding="utf-8"))
    shots = {s["id"]: s for s in ep["shots"]}
    missing = [sc["id"] for sc in tl["scenes"] if sc["id"] not in shots]
    if missing:
        sys.exit(f"[make_film] Cảnh trong kịch bản chưa có shot trong episode.json: {missing}")
    ep["shots"] = []
    for sc in tl["scenes"]:
        base = {k: v for k, v in shots[sc["id"]].items() if k != "parts"}
        parts = shots[sc["id"]].get("parts") or [{}]
        cues = [c for c in tl["cues"] if c["scene"] == sc["id"]]
        gaps = [(c["end"] + n["start"]) / 2 for c, n in zip(cues, cues[1:])]
        f0, f1 = round(sc["start"] * FPS), round(sc["end"] * FPS)
        weights = [p.get("weight", 1) for p in parts]
        cuts, acc = [f0], 0
        for w, nxt in zip(weights, parts[1:]):
            acc += w
            t = sc["start"] + (sc["end"] - sc["start"]) * acc / sum(weights)
            t = min(gaps, key=lambda g: abs(g - t)) if gaps else t
            if nxt.get("say"):  # phần này bắt đầu đúng lúc đọc tới câu có đoạn chữ này
                t = say_time(nxt["say"], cues)
                if t is None:
                    sys.exit(f"[make_film] cảnh {sc['id']}: không thấy lời \"{nxt['say']}\" trong script.md")
            cuts.append(min(max(round(t * FPS), cuts[-1] + FPS), f1 - FPS))
        cuts.append(f1)
        for k, part in enumerate(parts):
            a, b = cuts[k] / FPS, cuts[k + 1] / FPS
            shot = {**base, **{x: y for x, y in part.items() if x not in ("weight", "say", "extra")},
                    "id": sc["id"] if len(parts) == 1 else f"{sc['id']}~{k + 1}", "dur": b - a, "frames": cuts[k + 1] - cuts[k]}
            shot["overlays"] = [dict(o) for o in shot.get("overlays", [])]
            for o in shot["overlays"]:
                t = o["type"] in ("bignum", "money", "note") and number_time(o.get("value", o.get("text", "")), cues, a, b)
                if t:
                    o["from"] = round(max(0.3, min(t - a - 0.3, b - a - 3.5)), 2)  # hiện ít nhất khoảng 3 giây
                    o["to"] = round(min(b - a, o["from"] + 7), 2)
            nums = sorted((o for o in shot["overlays"] if o["type"] == "bignum"), key=lambda o: o.get("from", 0))
            for o, nxt in zip(nums, nums[1:]):  # hai số to cùng chỗ: số sau hiện thì số trước tắt
                nxt["from"] = max(nxt.get("from", 0), o.get("from", 0) + 2)
                o["to"] = min(o.get("to", b - a), nxt["from"])
            if burn:
                shot["overlays"] = shot.get("overlays", []) + [
                    {"type": "caption", "text": c["text"], "from": max(0, c["start"] - a), "to": min(b - a, c["end"] - a), "fade": 0.2}
                    for c in cues if c["start"] < b and c["end"] > a]
            ep["shots"].append(shot)
    p = out / "episode.timed.json"
    tmp = out / f".timed.{os.getpid()}"  # nhiều tiến trình cùng dựng một tập (tools/strip.py): thay file một lần, không ai đọc phải bản dở
    tmp.write_text(json.dumps(ep, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(p)
    return p, ep["shots"]


def write_srt(cues, path):
    def ts(x):
        ms = round(x * 1000)  # làm tròn cả mốc rồi mới tách: tách trước thì 29,9996 giây thành 29,000
        return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
    path.write_text("".join(f"{i}\n{ts(c['start'])} --> {ts(c['end'])}\n{c['text']}\n\n" for i, c in enumerate(cues, 1)),
                    encoding="utf-8")


def render(timed, shots, out, workers, shard=None, size=(1920, 1080)):
    """Render every shot in CHUNK-frame pieces (kept between runs). shard=(i, n): only pieces i, i+n, i+2n...,
    so n machines can share one episode; the run without a shard then finds every piece and only joins them."""
    chunks = out / "chunks"
    # Khúc cũ chỉ dùng lại khi cảnh và mã 3D không đổi (máy ghép trên Actions nhận khúc không kèm dấu: tin luôn).
    code = sorted(f for d in ("engine", "camera", "kit", "builders", "props", "overlays") for f in (ROOT / d).rglob("*.*") if f.is_file())
    stamp = hashlib.sha256(b"".join(f.read_bytes() for f in [timed, *code])).hexdigest()
    if (chunks / "stamp").exists() and (chunks / "stamp").read_text() != stamp:
        log("cảnh hoặc mã 3D đã đổi: render lại từ đầu")
        shutil.rmtree(chunks)
    chunks.mkdir(exist_ok=True)
    (chunks / "stamp").write_text(stamp)
    jobs = []
    for k, s in enumerate(shots):
        for a in range(0, s["frames"], CHUNK):
            jobs.append((k, s["id"], s["frames"], a, min(a + CHUNK, s["frames"])))
    if shard:
        jobs = jobs[shard[0]::shard[1]]
    rel = "/" + str(timed.relative_to(ROOT))

    def job(j):
        k, sid, n, a, b = j
        mp4 = chunks / f"{k:02d}_{sid}_{a:05d}.mp4"
        if mp4.exists():
            return mp4
        tmp = chunks / f"{k:02d}_{sid}_{a:05d}"
        for attempt in (1, 2):  # máy CI chậm có lúc quá giờ: thử lại một lần, khung đã render được giữ
            try:
                run(["node", ROOT / "engine/render.mjs", "--json", rel, "--shot", sid, "--frames", n, "--range", f"{a}:{b}",
                     "--w", size[0], "--h", size[1], "--outdir", tmp], cwd=ROOT, stdout=subprocess.DEVNULL)
                break
            except subprocess.CalledProcessError:
                if attempt == 2:
                    raise
                log(f"khúc {sid} {a}:{b} lỗi, thử lại")
        # Trần 1.000 kb/s: phim 10 phút dưới 100 MB, vừa giới hạn mỗi file của GitHub và gửi được qua điện thoại; hình phẳng nên mắt thường không thấy khác.
        run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", FPS, "-start_number", a + 1, "-i", tmp / "f_%05d.jpg",
             "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-maxrate", "1000k", "-bufsize", "4000k", "-pix_fmt", "yuv420p", "-r", FPS, mp4.with_suffix(".part.mp4")])
        mp4.with_suffix(".part.mp4").rename(mp4)
        shutil.rmtree(tmp)
        return mp4

    log(f"render {sum(s['frames'] for s in shots)} khung, {len(jobs)} khúc, {workers} luồng")
    with ThreadPoolExecutor(workers) as ex:
        files = list(ex.map(job, jobs))
    if shard:
        return None
    lst = out / "chunks.txt"
    lst.write_text("".join(f"file '{f.resolve()}'\n" for f in files))
    video = out / "video.mp4"
    run(["ffmpeg", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", video])
    return video


def music_bed(music, shots, out, total):
    """Music crossfaded into itself until long enough, faded out at the end, plus a soft whoosh on every cut."""
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(music)]))
    loops = max(1, int(total // (dur - 4)) + 1)
    fc, prev = "", "[0:a]"
    for i in range(1, loops):
        fc += f"{prev}[{i}:a]acrossfade=d=4[x{i}];"
        prev = f"[x{i}]"
    fc += f"{prev}atrim=0:{total:.3f},afade=t=in:d=0.5,afade=t=out:st={total - 3:.3f}:d=3[m];"
    cuts, t = [], 0.0
    for s in shots[:-1]:
        t += s["dur"]
        cuts.append(t)
    n = len(cuts)
    fc += (f"anoisesrc=c=pink:r=48000:d=0.9:a=0.5,bandpass=f=900:w=1400,afade=t=in:d=0.45,afade=t=out:st=0.45:d=0.45,"
           f"aformat=channel_layouts=stereo,volume=-6dB,asplit={n}" + "".join(f"[w{i}]" for i in range(n)) + ";")
    fc += "".join(f"[w{i}]adelay={int((c - 0.45) * 1000)}:all=1[d{i}];" for i, c in enumerate(cuts))
    fc += "[m]" + "".join(f"[d{i}]" for i in range(n)) + f"amix=inputs={n + 1}:duration=first:normalize=0[out]"
    bed = out / "music_bed.wav"
    run(["ffmpeg", "-loglevel", "error", "-y"] + ["-i", music] * loops + ["-filter_complex", fc, "-map", "[out]",
         "-ar", "48000", bed])
    return bed


def loudnorm(src, dst, target=-14):
    """Two-pass EBU R128: measure, then apply a linear gain so the level lands on target without pumping."""
    err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(src), "-af",
                          f"loudnorm=I={target}:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    m = json.loads(err[err.rindex("{"):err.rindex("}") + 1])
    run(["ffmpeg", "-loglevel", "error", "-y", "-i", src, "-af",
         f"loudnorm=I={target}:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:"
         f"measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,"
         "aresample=48000", "-ar", "48000", dst])


def master(video, bed, narr, music_db, out, final):
    """Music bed alone (text narration), or a recorded voice with the bed ducked under it; then -14 LUFS and mux."""
    mix = out / "mix.wav"
    if narr:
        fc = (f"[1:a]volume={music_db}dB[m];[0:a]aresample=48000,apad=whole_dur={probe_dur(bed):.3f},asplit[v][k];[m][k]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[d];"
              "[v][d]amix=inputs=2:duration=first:normalize=0[o]")
        run(["ffmpeg", "-loglevel", "error", "-y", "-i", narr, "-i", bed, "-filter_complex", fc, "-map", "[o]", mix])
    else:
        shutil.copy(bed, mix)
    norm = out / "master.wav"
    loudnorm(mix, norm)
    run(["ffmpeg", "-loglevel", "error", "-y", "-i", video, "-i", norm, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
         "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", final])


def qa(final, srt, mode, src_errors, total, out):
    probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(final)]))
    v = next(s for s in probe["streams"] if s["codec_type"] == "video")
    dur = float(probe["format"]["duration"])
    ebu = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(final), "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", ebu)[-1])
    peak = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", ebu)[-1])
    checks = [
        ("Độ phân giải 1920×1080", (v["width"], v["height"]) == (1920, 1080), f"{v['width']}×{v['height']}"),
        ("30 fps", v["r_frame_rate"] == "30/1", v["r_frame_rate"]),
        ("Thời lượng khớp lời dẫn", abs(dur - total) < 0.1, f"{dur:.2f}s / {total:.2f}s"),
        ("Dài 10–15 phút", 600 <= dur <= 900, f"{dur / 60:.1f} phút"),
        ("Loudness −14 LUFS ±1", abs(lufs + 14) <= 1, f"{lufs} LUFS"),
        ("True peak ≤ −1 dBTP", peak <= -0.9, f"{peak} dBTP"),
        ("Phụ đề .srt có nội dung", srt.exists() and srt.stat().st_size > 0, srt.name),
        ("Lời dẫn", mode != "lời dẫn hiện chữ", mode),
        ("Phụ đề không nhắc tên giọng", not re.search(r"(mình|tôi) là hải đăng", srt.read_text(encoding="utf-8"), re.I), "—"),
        ("Mọi con số có nguồn [Sx]", not src_errors, "; ".join(src_errors) or "đủ"),
    ]
    ok = all(c[1] for c in checks)
    md = [f"# QA {final.name}: **{'ĐẠT' if ok else 'CHƯA ĐẠT'}**", "", "| Kiểm tra | Kết quả | Giá trị |", "|---|---|---|"]
    md += [f"| {n} | {'✓' if r else '✗'} | {val} |" for n, r, val in checks]
    (out / "qa.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    ap.add_argument("--script", help="mặc định episodes/<Mã>/script.md")
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice-dir", help="thư mục thu âm giọng người thật, mỗi cảnh một file <id>.wav")
    ap.add_argument("--no-voice", action="store_true", help="bỏ qua voice/<Mã>, chỉ hiện chữ")
    ap.add_argument("--burn-captions", action="store_true", help="vẫn hiện lời dẫn trên hình khi có giọng người thật")
    ap.add_argument("--music", default=str(ROOT / "assets/music/orchestral_wonder.ogg"))
    ap.add_argument("--music-db", default="-8", help="mức nhạc dưới giọng người thật")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    ap.add_argument("--shard", help="i/n: chỉ render phần khúc thứ i trên n máy (GitHub Actions), không ghép")
    a = ap.parse_args()

    epdir = ROOT / "episodes" / a.ep
    script = (ROOT / (a.script or f"episodes/{a.ep}/script.md")).resolve()
    out = ROOT / "build" / a.ep / script.stem
    out.mkdir(parents=True, exist_ok=True)
    final = (ROOT / a.out).resolve()
    final.parent.mkdir(parents=True, exist_ok=True)
    text = script.read_text(encoding="utf-8")

    src_errors = check_sources(script, epdir / "sources.md")
    for e in src_errors:
        log("NGUỒN: " + e)
    if a.voice_dir:
        tl, narr = voice_timeline(text, (ROOT / a.voice_dir).resolve(), out)
        mode, burn = "giọng người thật", a.burn_captions
    elif not a.no_voice and (ROOT / "voice" / a.ep / "timeline.json").exists():
        if stale(a.ep):
            sys.exit(f"[make_film] voice/{a.ep} cũ hơn script.md: chạy lại python3 tools/voice.py {a.ep}")
        tl = json.loads((ROOT / "voice" / a.ep / "timeline.json").read_text(encoding="utf-8"))
        narr = ROOT / "voice" / a.ep / "narration.opus"
        mode, burn = "giọng thuyết minh", a.burn_captions
    else:
        tl, narr = text_timeline(text), None
        mode, burn = "lời dẫn hiện chữ", True
    log(f"{mode}: {len(tl['scenes'])} cảnh, {len(tl['cues'])} câu, {tl['durationSec'] / 60:.1f} phút")
    timed, shots = timed_episode(epdir / "episode.json", tl, out, burn)
    total = sum(s["frames"] for s in shots) / FPS
    if a.shard:
        i, n = map(int, a.shard.split("/"))
        render(timed, shots, out, a.workers, (i, n))
        log(f"xong phần {i}/{n}: {out / 'chunks'}")
        return
    video = render(timed, shots, out, a.workers)
    bed = music_bed(Path(a.music), shots, out, total)
    master(video, bed, narr, a.music_db, out, final)
    srt = final.with_suffix(".srt")
    write_srt(tl["cues"], srt)
    # Thumbnail: the hook's title card fully on screen, rendered without the caption strip.
    hook = shots[0]
    t_thumb = min(hook["dur"] - 0.2, next((o["from"] + 0.6 for o in hook.get("overlays", []) if o["type"] == "title"), hook["dur"] / 2))
    ep = json.loads(timed.read_text(encoding="utf-8"))
    ep["shots"][0]["overlays"] = [o for o in hook.get("overlays", []) if o["type"] != "caption"]
    tj = out / "episode.thumb.json"
    tj.write_text(json.dumps(ep, ensure_ascii=False), encoding="utf-8")
    run(["node", ROOT / "engine/render.mjs", "--json", "/" + str(tj.relative_to(ROOT)), "--shot", hook["id"],
         "--at", f"{t_thumb / hook['dur']:.4f}", "--w", 1280, "--h", 720, "--out", final.with_name(final.stem + "_thumb.jpg")],
        cwd=ROOT, stdout=subprocess.DEVNULL)
    ok = qa(final, srt, mode, src_errors, total, out)
    shutil.copy(out / "qa.md", final.with_name(final.stem + "_qa.md"))
    sys.exit(0 if ok else 2)


if __name__ == "__main__":
    main()
