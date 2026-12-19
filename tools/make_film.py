#!/usr/bin/env python3
"""Một lệnh: kịch bản → giọng đọc → căn cảnh theo giọng → render 1080p30 theo khúc → nhạc/SFX → phụ đề → thumbnail → QA → MP4.

    python3 tools/make_film.py --ep XTN01 --script episodes/XTN01/test60.md --out previews/step2/XTN01_test60.mp4

Kịch bản: "# Cảnh <id>" mở cảnh, <id> là id shot trong episode.json; [Sx] là mã nguồn trong sources.md.
Chạy lại cùng lệnh thì chỉ làm phần còn thiếu (giọng có cache, khúc video đã render được giữ lại).
"""
import argparse, json, os, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKILL = Path(os.environ.get("VIENEU_SKILL", "/root/.claude/plugins/synced/18850261-196f-48af-9e69-f0b0f882bb9a_049df3ef-5e64-46d8-8a5c-666b76337ae3/vieneu-tts/skills/vieneu-tts"))
VPY = Path(os.environ.get("VIENEU_PY", Path.home() / ".vieneu-tts/venv/bin/python"))
FPS = 30
CHUNK = 120  # frames per render job
TAIL = 1.5   # seconds of picture after the last word
NUM = re.compile(r"\d|\b(mươi|trăm|nghìn|triệu|tỷ|phần trăm|rưỡi)\b", re.I)
TAG = re.compile(r" ?\[(S\d+)\]")


def run(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], check=True, **kw)


def log(msg):
    print(f"[make_film] {msg}", flush=True)


def check_sources(script, sources):
    """Every [Sx] must exist in sources.md; every spoken line with a number must carry a tag."""
    known = set(re.findall(r"^\| (S\d+) \|", sources.read_text(encoding="utf-8"), re.M))
    errors = []
    for n, line in enumerate(script.read_text(encoding="utf-8").splitlines(), 1):
        s = line.strip()
        if not s or s.startswith(("//", "#", "[voice", "[pause")):
            continue
        tags = TAG.findall(s)
        errors += [f"dòng {n}: [{t}] không có trong sources.md" for t in tags if t not in known]
        if NUM.search(TAG.sub("", s)) and not tags:
            errors.append(f"dòng {n}: có con số nhưng không có mã nguồn: {s}")
    return errors


def voice(script, out, voice_name):
    txt = out / "voice_script.txt"
    txt.write_text(TAG.sub("", script.read_text(encoding="utf-8")), encoding="utf-8")
    vdir = out / "voice"
    r = subprocess.run([str(VPY), str(SKILL / "scripts/vieneu_tts.py"), "script", str(txt), "-o", str(vdir),
                        "--voice", voice_name, "--fps", str(FPS)], text=True)
    if r.returncode == 1:
        sys.exit("[make_film] VieNeu lỗi, dừng.")
    return vdir, json.loads((vdir / "timeline.json").read_text(encoding="utf-8"))


def timed_episode(ep_path, timeline, out):
    """Shot i runs from its scene's start to the next scene's start; the first from 0, the last to the end + TAIL."""
    ep = json.loads(ep_path.read_text(encoding="utf-8"))
    shots = {s["id"]: s for s in ep["shots"]}
    scenes = timeline["scenes"]
    ids = [sc["title"].removeprefix("Cảnh ").strip() for sc in scenes]
    missing = [i for i in ids if i not in shots]
    if missing:
        sys.exit(f"[make_film] Cảnh trong kịch bản chưa có shot trong episode.json: {missing}")
    total = timeline["durationSec"] + TAIL
    starts = [0.0] + [sc["start"] for sc in scenes[1:]]
    # Snap cuts to whole frames so the video length matches the audio exactly.
    cuts = [round(x * FPS) for x in starts] + [round(total * FPS)]
    ep["shots"] = []
    for k, i in enumerate(ids):
        frames = cuts[k + 1] - cuts[k]
        ep["shots"].append({**shots[i], "dur": frames / FPS, "frames": frames})
    p = out / "episode.timed.json"
    p.write_text(json.dumps(ep, ensure_ascii=False, indent=1), encoding="utf-8")
    return p, ep["shots"]


def render(timed, shots, out, workers):
    chunks = out / "chunks"
    chunks.mkdir(exist_ok=True)
    jobs = []
    for k, s in enumerate(shots):
        for a in range(0, s["frames"], CHUNK):
            jobs.append((k, s["id"], s["frames"], a, min(a + CHUNK, s["frames"])))
    rel = "/" + str(timed.relative_to(ROOT))

    def job(j):
        k, sid, n, a, b = j
        mp4 = chunks / f"{k:02d}_{sid}_{a:05d}.mp4"
        if mp4.exists():
            return mp4
        tmp = chunks / f"{k:02d}_{sid}_{a:05d}"
        run(["node", ROOT / "engine/render.mjs", "--json", rel, "--shot", sid, "--frames", n, "--range", f"{a}:{b}",
             "--outdir", tmp], cwd=ROOT, stdout=subprocess.DEVNULL)
        run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", FPS, "-start_number", a + 1, "-i", tmp / "f_%05d.jpg",
             "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", FPS, mp4.with_suffix(".part.mp4")])
        mp4.with_suffix(".part.mp4").rename(mp4)
        shutil.rmtree(tmp)
        return mp4

    log(f"render {sum(s['frames'] for s in shots)} khung, {len(jobs)} khúc, {workers} luồng")
    with ThreadPoolExecutor(workers) as ex:
        files = list(ex.map(job, jobs))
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


def qa(final, srt, vdir, src_errors, total, out):
    probe = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(final)]))
    v = next(s for s in probe["streams"] if s["codec_type"] == "video")
    dur = float(probe["format"]["duration"])
    ebu = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(final), "-af", "ebur128=peak=true", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    lufs = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", ebu)[-1])
    peak = float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", ebu)[-1])
    vq = json.loads((vdir / "qa_report.json").read_text(encoding="utf-8"))
    checks = [
        ("Độ phân giải 1920×1080", (v["width"], v["height"]) == (1920, 1080), f"{v['width']}×{v['height']}"),
        ("30 fps", v["r_frame_rate"] == "30/1", v["r_frame_rate"]),
        ("Thời lượng khớp giọng + đuôi", abs(dur - total) < 0.1, f"{dur:.2f}s / {total:.2f}s"),
        ("Loudness −14 LUFS ±1", abs(lufs + 14) <= 1, f"{lufs} LUFS"),
        ("True peak ≤ −1 dBTP", peak <= -0.9, f"{peak} dBTP"),
        ("Phụ đề .srt có nội dung", srt.exists() and srt.stat().st_size > 0, srt.name),
        ("QA giọng đọc không lỗi", vq.get("status") in ("pass", "warn"), vq.get("status")),
        ("Mọi con số có nguồn [Sx]", not src_errors, "; ".join(src_errors) or "đủ"),
    ]
    ok = all(c[1] for c in checks)
    md = [f"# QA {final.name}: **{'ĐẠT' if ok else 'CHƯA ĐẠT'}**", "", "| Kiểm tra | Kết quả | Giá trị |", "|---|---|---|"]
    md += [f"| {n} | {'✓' if r else '✗'} | {val} |" for n, r, val in checks]
    md += ["", "Nhắc: Luật Trí tuệ nhân tạo 134/2025/QH15 — giọng đọc là AI, ghi rõ trong mô tả video hoặc chữ trên hình khi đăng."]
    (out / "qa.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md))
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", required=True)
    ap.add_argument("--script", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--voice", default="Thiện Minh")
    ap.add_argument("--music", default=str(ROOT / "assets/music/orchestral_wonder.ogg"))
    ap.add_argument("--music-db", default="-8")
    ap.add_argument("--workers", type=int, default=max(1, (os.cpu_count() or 2) - 1))
    a = ap.parse_args()

    epdir = ROOT / "episodes" / a.ep
    script = (ROOT / a.script).resolve()
    out = ROOT / "build" / a.ep / script.stem
    out.mkdir(parents=True, exist_ok=True)
    final = (ROOT / a.out).resolve()
    final.parent.mkdir(parents=True, exist_ok=True)

    src_errors = check_sources(script, epdir / "sources.md")
    for e in src_errors:
        log("NGUỒN: " + e)
    vdir, timeline = voice(script, out, a.voice)
    timed, shots = timed_episode(epdir / "episode.json", timeline, out)
    total = sum(s["frames"] for s in shots) / FPS
    video = render(timed, shots, out, a.workers)
    bed = music_bed(Path(a.music), shots, out, total)
    run([VPY, SKILL / "scripts/vieneu_tts.py", "mix", "--narration", vdir / "narration.wav", "--music", bed,
         "--music-db", a.music_db, "--video", video, "--lufs", "-14", "--out", final])
    srt = final.with_suffix(".srt")
    shutil.copy(vdir / "captions.srt", srt)
    # Thumbnail: the frame where the hook's title card is fully on screen.
    hook = shots[0]
    t_thumb = min(hook["dur"] - 0.2, next((o["from"] + 0.6 for o in hook.get("overlays", []) if o["type"] == "title"), hook["dur"] / 2))
    run(["ffmpeg", "-loglevel", "error", "-y", "-ss", f"{t_thumb:.2f}", "-i", final, "-frames:v", "1", "-vf", "scale=1280:720",
         "-q:v", "2", final.with_name(final.stem + "_thumb.jpg")])
    ok = qa(final, srt, vdir, src_errors, total, out)
    shutil.copy(out / "qa.md", final.with_name(final.stem + "_qa.md"))
    sys.exit(0 if ok else 2)


if __name__ == "__main__":
    main()
