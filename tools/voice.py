#!/usr/bin/env python3
"""Đọc lời dẫn bằng VieNeu-TTS, giọng Hải Đăng (docs/GIONG_THUYET_MINH.md) → voice/<Mã>/narration.opus + timeline.json.

    python3 tools/voice.py XTN16 XTN27     # vài tập; tập đã đọc và kịch bản không đổi thì bỏ qua
    python3 tools/voice.py --check         # tập nào thiếu hoặc cũ so với script.md

Cần skill vieneu-tts đã cài (sh <skill>/scripts/install.sh). tools/make_film.py tự dùng voice/<Mã>/ khi có.
"""
import argparse, glob, hashlib, json, os, re, subprocess, sys, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from script_check import scene_lines

VOICE, FPS = "Hải Đăng", 30
TAIL = 1.2
# Nhịp thuyết minh: đọc chậm lại còn 93%, nghỉ thêm giữa câu và giữa cảnh. Tập ngắn được nghỉ nhiều hơn để đủ MIN_LEN.
PACE = {"tempo": 0.93, "line": (0.12, 0.65), "scene": (0.8, 2.4), "min": 620}


def spoken(code):
    """(id cảnh, các câu đọc) và mã băm để biết kịch bản đã đổi."""
    text = (ROOT / "episodes" / code / "script.md").read_text(encoding="utf-8")
    sc = scene_lines(text)
    return sc, hashlib.sha256(json.dumps([VOICE, PACE, sc], ensure_ascii=False).encode()).hexdigest()[:16]


def raw_hash(sc):
    """Mã băm của bản đọc trước khi có PACE (nhịp gốc của máy đọc)."""
    return hashlib.sha256(json.dumps([VOICE, sc], ensure_ascii=False).encode()).hexdigest()[:16]


def stale(code):
    f = ROOT / "voice" / code / "timeline.json"
    return not f.exists() or json.loads(f.read_text(encoding="utf-8"))["hash"] != spoken(code)[1]


def find_tool():
    hits = sorted(h for d in ("plugins", "skills") for h in glob.glob(os.path.expanduser(f"~/.claude/{d}/**/vieneu-tts/scripts/vieneu_tts.py"), recursive=True))
    if not hits:
        sys.exit("[voice] không thấy skill vieneu-tts")
    return hits[0]


def pace(wav, tl, out):
    """Giãn nhịp narration.wav theo PACE, ghi ra `out`; sửa giờ trong tl cho khớp."""
    long = tl["segments"][-1]["end"] > 800  # tập vốn đã dài: giữ tốc độ gốc để không quá 15 phút
    k, tmp = 1.0 if long else PACE["tempo"], out.with_suffix(".tempo.wav")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", wav, "-af", f"atempo={k}", "-ac", "1", "-ar", "48000", "-c:a", "pcm_s16le", tmp], check=True)
    with wave.open(str(tmp)) as w:
        rate, pcm = w.getframerate(), w.readframes(w.getnframes())
    tmp.unlink()
    seg = tl["segments"]
    cuts = [((a["end"] + b["start"]) / 2 / k, a["scene"] != b["scene"]) for a, b in zip(seg, seg[1:])]  # giữa mỗi khoảng nghỉ
    ns = sum(c[1] for c in cuts)
    lo, hi = ((len(cuts) - ns) * PACE["line"][i] + ns * PACE["scene"][i] for i in (0, 1))
    f = min(1, max(0, (PACE["min"] - TAIL - len(pcm) / 2 / rate - lo) / (hi - lo)))
    add = [(t, PACE["scene" if sc else "line"][0] * (1 - f) + PACE["scene" if sc else "line"][1] * f) for t, sc in cuts]
    parts, last = [], 0
    for t, gap in add:
        i = int(t * rate) * 2
        parts += [pcm[last:i], bytes(int(gap * rate) * 2)]
        last = i
    with wave.open(str(out), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate)
        w.writeframes(b"".join(parts + [pcm[last:]]))
    shift = lambda t: t / k + sum(g for c, g in add if c <= t / k)
    for x in tl["scenes"] + tl["segments"] + tl["captions"]:
        mid = (x["start"] + x["end"]) / 2
        x["start"], x["end"] = (shift(x["start"]), shift(x["end"])) if x not in tl["captions"] else \
            (x["start"] / k + shift(mid) - mid / k, x["end"] / k + shift(mid) - mid / k)


def read(code):
    sc, h = spoken(code)
    named = [l for _, ls in sc for l in ls if re.search(r"(mình|tôi) là hải đăng|giọng (đọc )?hải đăng", l, re.I)]
    if named:
        sys.exit(f"[voice] {code}: lời đọc nhắc tên giọng: {named}")
    work, out = ROOT / "build" / code / "voice", ROOT / "voice" / code
    work.mkdir(parents=True, exist_ok=True)
    out.mkdir(parents=True, exist_ok=True)
    (work / "in.txt").write_text("\n\n".join(f"# {i}\n\n" + "\n".join(ls) for i, ls in sc) + "\n", encoding="utf-8")
    py = Path(os.environ.get("VIENEU_TTS_HOME", os.path.expanduser("~/.vieneu-tts"))) / "venv/bin/python"
    r = subprocess.run([py, find_tool(), "script", work / "in.txt", "-o", work / "out", "--voice", VOICE, "--fps", str(FPS), "--lexicon", ROOT / "assets/voice_lexicon.json"],
                       stdout=subprocess.PIPE, text=True)
    if r.returncode:
        print(f"[voice] {code}: QA giọng chưa đạt (mã {r.returncode}), xem {work}/out/qa_report.md", file=sys.stderr)
        if r.returncode != 2:
            return False
    tl = json.loads((work / "out/timeline.json").read_text(encoding="utf-8"))
    if [s["title"] for s in tl["scenes"]] != [i for i, _ in sc]:
        sys.exit(f"[voice] {code}: cảnh trong bản đọc không khớp script.md")
    finish(code, work / "out/narration.wav", tl, h, "QA đạt" if not r.returncode else "QA CHƯA ĐẠT")
    return r.returncode == 0


def repace(code):
    """Bản đã commit đọc theo nhịp gốc, kịch bản không đổi: chỉ giãn nhịp, không đọc lại."""
    out, (sc, h) = ROOT / "voice" / code, spoken(code)
    if not (out / "timeline.json").exists():
        return False
    old = json.loads((out / "timeline.json").read_text(encoding="utf-8"))
    if old["hash"] != raw_hash(sc):
        return False
    segs = []
    for c in old["cues"]:  # máy đọc luôn nghỉ ≥ 0,3 s giữa hai đoạn; phụ đề cắt giữa câu thì sát nhau
        if segs and segs[-1]["scene"] == c["scene"] and c["start"] - segs[-1]["end"] < 0.15:
            segs[-1]["end"] = c["end"]
        else:
            segs.append({"scene": c["scene"], "start": c["start"], "end": c["end"]})
    scenes = [{"title": i, "start": min(g["start"] for g in segs if g["scene"] == i), "end": max(g["end"] for g in segs if g["scene"] == i)} for i, _ in sc]
    work = ROOT / "build" / code / "voice"
    work.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", out / "narration.opus", "-ar", "48000", work / "raw.wav"], check=True)
    finish(code, work / "raw.wav", {"scenes": scenes, "segments": segs, "captions": old["cues"]}, h, "giãn nhịp từ bản đã đọc")
    return True


def finish(code, wav, tl, h, note):
    """Giãn nhịp, chốt ranh giới cảnh, ghi voice/<Mã>/."""
    work, out = ROOT / "build" / code / "voice", ROOT / "voice" / code
    pace(wav, tl, work / "paced.wav")
    sc_t, scenes = tl["scenes"], []
    for k, s in enumerate(sc_t):  # ranh giới cảnh = giữa khoảng nghỉ, đúng khung hình
        a = scenes[-1]["end"] if scenes else 0.0
        b = (s["end"] + sc_t[k + 1]["start"]) / 2 if k + 1 < len(sc_t) else s["end"] + TAIL
        scenes.append({"id": s["title"], "start": a, "end": round(b * FPS) / FPS})
    cues = []
    for c in tl["captions"]:
        mid = (c["start"] + c["end"]) / 2
        cues.append({"scene": next(s["id"] for s in scenes if mid < s["end"]), "start": c["start"], "end": c["end"], "text": " ".join(c["text"].split())})
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", work / "paced.wav", "-ac", "1", "-c:a", "libopus", "-b:a", "40k",
                    "-map_metadata", "-1", out / "narration.opus"], check=True)
    (out / "timeline.json").write_text(json.dumps({"hash": h, "aiGenerated": True, "durationSec": scenes[-1]["end"], "scenes": scenes, "cues": cues},
                                                  ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[voice] {code}: {scenes[-1]['end'] / 60:.1f} phút, {len(cues)} câu, {note}", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("codes", nargs="*")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    codes = a.codes or sorted(p.name for p in (ROOT / "episodes").glob("XTN*") if "(chưa viết)" not in (p / "script.md").read_text(encoding="utf-8"))
    todo = [c for c in codes if stale(c)]
    if a.check:
        print(f"có giọng: {len(codes) - len(todo)}/{len(codes)}; cần đọc: {' '.join(todo) or 'không'}")
        sys.exit(1 if todo else 0)
    sys.exit(0 if all([repace(c) or read(c) for c in todo]) else 2)
