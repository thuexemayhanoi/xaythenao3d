"""Checks shared by make_film.py and api_write.py: sources for every number, scene structure, on-screen narration timing."""
import re
from pathlib import Path

NOT_NUM = re.compile(r"\b[23]D\b|\btỷ (giá|lệ|trọng)\b|\b(Quốc lộ|QL|Đường|Cao tốc) \d+\b", re.I)  # không phải số liệu
NUM = re.compile(r"\d|\b(mươi|trăm|nghìn|triệu|tỷ|phần trăm|rưỡi)\b", re.I)
TAG = re.compile(r" ?\[(S\d+)\]")
SCENE = re.compile(r"^# Cảnh (\S+)\s*$")
SCENE_ID = re.compile(r"^[a-z0-9][a-z0-9_-]*$")
# Narration is on-screen text (no AI voice). Each caption stays up long enough to read:
# CPS characters per second plus a beat, clamped; long lines split at commas.
CPS, CUE_PAD, CUE_MIN, CUE_MAX, CUE_GAP = 17, 0.5, 2.0, 8.0, 0.15
SCENE_LEAD, SCENE_TAIL, SCENE_MIN, MAX_CUE_CHARS = 0.6, 0.8, 4.0, 95
FPS = 30


def source_ids(sources_text):
    return set(re.findall(r"^\| (S\d+) \|", sources_text, re.M))


def check_sources(script, sources):
    """Every [Sx] must exist in sources.md; every spoken line with a number must carry a tag."""
    text = script.read_text(encoding="utf-8") if isinstance(script, Path) else script
    src = sources.read_text(encoding="utf-8") if isinstance(sources, Path) else sources
    known = source_ids(src)
    # Tên công trình có số ("Landmark 81", "Taipei 101") lấy từ dòng đầu sources.md: không phải số liệu cần nguồn.
    m = re.match(r"#.*?XTN\d+\s+(.+)", src.splitlines()[0] if src else "")
    name = re.sub(r"\s*\(.*", "", m.group(1)).strip() if m and re.search(r"\d", m.group(1)) else ""
    errors = []
    for n, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        if not s or s.startswith(("//", "#", "[voice", "[pause")):
            continue
        tags = TAG.findall(s)
        errors += [f"dòng {n}: [{t}] không có trong sources.md" for t in tags if t not in known]
        if NUM.search(NOT_NUM.sub("", TAG.sub("", s.replace(name, "") if name else s))) and not tags:
            errors.append(f"dòng {n}: có con số nhưng không có mã nguồn: {s}")
    return errors


def scene_lines(text):
    """[(scene id, [caption lines])]: comments, [voice]/[pause] lines and source tags removed."""
    out = []
    for line in text.splitlines():
        s = line.strip()
        m = SCENE.match(s)
        if m:
            out.append((m.group(1), []))
        elif out and s and not s.startswith(("//", "#", "[voice", "[pause")):
            out[-1][1].append(TAG.sub("", s).strip())
    return out


def split_caption(line, limit=MAX_CUE_CHARS):
    """Break a long sentence at commas/semicolons (else spaces) into pieces of at most ~limit chars."""
    if len(line) <= limit:
        return [line]
    parts, cur = [], ""
    for tok in re.split(r"(?<=[,;:])\s+", line):
        if cur and len(cur) + 1 + len(tok) > limit:
            parts.append(cur)
            cur = tok
        else:
            cur = f"{cur} {tok}".strip()
    parts.append(cur)
    res = []
    for p in parts:  # a comma-less run that is still too long: split on words
        while len(p) > limit:
            cut = p.rfind(" ", 0, limit)
            cut = cut if cut > 0 else limit
            res.append(p[:cut])
            p = p[cut:].strip()
        res.append(p)
    return res


def cue_seconds(piece):
    return min(CUE_MAX, max(CUE_MIN, len(piece) / CPS + CUE_PAD))


def text_timeline(text):
    """Scene and caption timing for a text-narrated film. Scene bounds fall on whole frames."""
    scenes, cues, t = [], [], 0.0
    for sid, lines in scene_lines(text):
        start = t
        c = start + SCENE_LEAD
        for line in lines:
            for piece in split_caption(line):
                d = cue_seconds(piece)
                cues.append({"scene": sid, "start": round(c, 3), "end": round(c + d, 3), "text": piece})
                c += d + CUE_GAP
        end = max(c - CUE_GAP + SCENE_TAIL, start + SCENE_MIN)
        t = round(end * FPS) / FPS
        scenes.append({"id": sid, "start": start, "end": t})
    return {"scenes": scenes, "cues": cues, "durationSec": t}


def spoken_stats(text):
    """Scene ids, syllable count and the on-screen narration length in seconds."""
    tl = text_timeline(text)
    words = sum(len(re.findall(r"\w+", l)) for _, ls in scene_lines(text) for l in ls)
    return {"scenes": [s["id"] for s in tl["scenes"]], "syllables": words, "seconds": round(tl["durationSec"])}


def check_script(text, sources_text, minutes=(12, 15)):
    """Structure rules for a full episode script. Returns (errors, stats)."""
    st = spoken_stats(text)
    errors = check_sources(text, sources_text)
    ids = st["scenes"]
    if not ids:
        errors.append("không có dòng '# Cảnh <id>' nào")
    else:
        bad = [i for i in ids if not SCENE_ID.match(i)]
        if bad:
            errors.append(f"id cảnh phải là chữ thường không dấu, số, '-' hoặc '_': {bad}")
        dup = sorted({i for i in ids if ids.count(i) > 1})
        if dup:
            errors.append(f"id cảnh bị trùng: {dup}")
        if ids[0] != "hook":
            errors.append("cảnh đầu phải là '# Cảnh hook' (mở bằng câu hỏi)")
        if ids[-1] != "outro":
            errors.append("cảnh cuối phải là '# Cảnh outro' (kết bằng con số)")
        if "money" not in ids:
            errors.append("thiếu cảnh '# Cảnh money' (góc tiền bạc)")
        hook = re.search(r"^# Cảnh hook\s*$(.*?)(?=^# Cảnh |\Z)", text, re.M | re.S)
        if hook and "?" not in hook.group(1):
            errors.append("cảnh hook chưa có câu hỏi (dấu '?')")
    lo, hi = minutes
    if not lo * 60 <= st["seconds"] <= hi * 60:
        errors.append(f"độ dài {st['seconds'] / 60:.1f} phút khi hiện chữ ({st['syllables']} âm tiết), cần {lo}–{hi} phút")
    return errors, st
