"""Checks shared by make_film.py and api_write.py: sources for every number, scene structure, spoken length."""
import re
from pathlib import Path

NUM = re.compile(r"\d|\b(mươi|trăm|nghìn|triệu|tỷ|phần trăm|rưỡi)\b", re.I)
TAG = re.compile(r" ?\[(S\d+)\]")
SCENE = re.compile(r"^# Cảnh (\S+)\s*$")
SCENE_ID = re.compile(r"^[a-z0-9][a-z0-9_-]*$")
# VieNeu (Thiện Minh) measured on test60.md: 243 syllables, 7 scenes, 7 paragraphs -> 63.7 s.
SYL_PER_SEC, SCENE_PAUSE, PARA_PAUSE = 4.7, 1.1, 0.65


def source_ids(sources_text):
    return set(re.findall(r"^\| (S\d+) \|", sources_text, re.M))


def check_sources(script, sources):
    """Every [Sx] must exist in sources.md; every spoken line with a number must carry a tag."""
    text = script.read_text(encoding="utf-8") if isinstance(script, Path) else script
    src = sources.read_text(encoding="utf-8") if isinstance(sources, Path) else sources
    known = source_ids(src)
    errors = []
    for n, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        if not s or s.startswith(("//", "#", "[voice", "[pause")):
            continue
        tags = TAG.findall(s)
        errors += [f"dòng {n}: [{t}] không có trong sources.md" for t in tags if t not in known]
        if NUM.search(TAG.sub("", s)) and not tags:
            errors.append(f"dòng {n}: có con số nhưng không có mã nguồn: {s}")
    return errors


def spoken_stats(text):
    """Scene ids, syllable count and the estimated read-out length in seconds."""
    scenes, words, paras, prev_blank = [], 0, 0, True
    for line in text.splitlines():
        s = line.strip()
        m = SCENE.match(s)
        if m:
            scenes.append(m.group(1))
            prev_blank = True
            continue
        if not s or s.startswith(("//", "#", "[voice", "[pause")):
            prev_blank = True
            continue
        paras += prev_blank
        prev_blank = False
        words += len(re.findall(r"\w+", TAG.sub("", s)))
    secs = words / SYL_PER_SEC + len(scenes) * SCENE_PAUSE + paras * PARA_PAUSE
    return {"scenes": scenes, "syllables": words, "seconds": round(secs)}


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
        errors.append(f"độ dài ước tính {st['seconds'] / 60:.1f} phút ({st['syllables']} âm tiết), cần {lo}–{hi} phút")
    return errors, st
