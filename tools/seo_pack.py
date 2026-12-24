#!/usr/bin/env python3
"""Gói đăng YouTube: youtube/<Mã>/ gồm phụ đề .srt, ảnh bìa _thumbnail.jpg và metadata .json, cộng youtube/index.json.

    python3 tools/seo_pack.py ask            # hỏi Claude API: chương ứng với cảnh nào, chữ ngắn trên ảnh bìa (tốn tiền, ghi logs/)
    python3 tools/seo_pack.py build          # ghép .srt và .json từ voice/, seo.md, Excel (không tốn tiền)
    python3 tools/seo_pack.py thumbs         # vẽ ảnh bìa (tools/thumbs.mjs)
    python3 tools/seo_pack.py check          # kiểm tra cả gói theo giới hạn của YouTube
Ảnh bìa do tools/thumbs.mjs vẽ từ mục "thumb" trong youtube/<Mã>/chapters.json.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import api_write as aw
from make_film import write_srt

OUT = ROOT / "youtube"
MODEL = "claude-sonnet-5-5"
TITLE_MAX, DESC_MAX, TAGS_MAX = 100, 5000, 500  # giới hạn YouTube: ký tự, byte, ký tự
TITLE_PICK = {"XTN11": 1}  # phương án 1 ghi "cao nhất thế giới cổ đại", trong khi Kim Tự Tháp Giza cao hơn
AI_LINE = "Giọng thuyết minh được tạo bằng AI; lời dẫn được soạn với sự hỗ trợ của AI. Hình là mô phỏng 3D minh họa."


def seo(code):
    t = (ROOT / "episodes" / code / "seo.md").read_text(encoding="utf-8")
    part = lambda name: re.search(rf"^## {name}.*?\n(.*?)(?=^## |\Z)", t, re.S | re.M)[1].strip()
    return {"titles": re.findall(r"^\d\.\s*(.+)$", part("Tiêu đề"), re.M), "desc": part("Mô tả"),
            "chapters": [re.sub(r"^\[.*?\]\s*", "", l).strip() for l in part("Chương").splitlines() if l.strip()],
            "tags": [x.strip() for x in part("Thẻ").replace("\n", " ").split(",") if x.strip()],
            "hashtags": re.findall(r"#\w+", part("Hashtag"))}


def timeline(code):
    return json.loads((ROOT / "voice" / code / "timeline.json").read_text(encoding="utf-8"))


SCHEMA = {"type": "object", "additionalProperties": False, "required": ["chapters", "thumb"], "properties": {
    "chapters": {"type": "array", "items": {"type": "object", "additionalProperties": False, "required": ["scene", "title"],
                 "properties": {"scene": {"type": "string"}, "title": {"type": "string"}}}},
    "thumb": {"type": "object", "additionalProperties": False, "required": ["big", "small"],
              "properties": {"big": {"type": "string"}, "small": {"type": "string"}}}}}

ASK = """Phim YouTube tiếng Việt "{title}" (kênh Xây Thế Nào 3D). Làm hai việc.

1) chapters: gán mỗi chương vào cảnh mà chương đó BẮT ĐẦU. "scene" là mã cảnh có trong danh sách; giữ thứ tự thời gian của phim, mỗi cảnh dùng nhiều nhất một lần, chương đầu là cảnh "{first}". Tên chương phải đúng với lời đọc từ cảnh đó tới chương kế tiếp. Dùng lại tên chương có sẵn; chỉ sửa, đổi thứ tự hay bỏ khi nó không khớp lời đọc. Tên tối đa 60 ký tự.

2) thumb: chữ trên ảnh bìa, phải đọc được trên điện thoại và gây tò mò mà không nói quá.
"big": 1–3 từ hoặc một con số kèm đơn vị, tối đa 12 ký tự. "small": một cụm bổ nghĩa cho "big", 2–5 từ, tối đa 24 ký tự, không lặp lại "big". Đọc liền hai dòng phải hiểu ngay. Mọi con số phải có trong lời đọc và đúng ý nghĩa của nó ở đó; số ước tính thì ghi "~" hoặc "khoảng". Không dấu chấm than, không biểu tượng.

Chương có sẵn:
{chapters}

Các cảnh và lời đọc:
{scenes}"""


def ask(codes):
    import anthropic
    from concurrent.futures import ThreadPoolExecutor
    aw.load_env()
    client = anthropic.Anthropic()
    titles = {e["code"]: e["meta"]["title"] for e in aw.load_episodes()}
    aw.budget_check(len(codes))

    def one(code):
        tl, s = timeline(code), seo(code)
        scenes = "\n".join(f"[{x['id']}] " + " ".join(c["text"] for c in tl["cues"] if x["start"] - .01 <= c["start"] < x["end"] - .01) for x in tl["scenes"])
        prompt = ASK.format(title=titles[code], first=tl["scenes"][0]["id"], chapters="\n".join(s["chapters"]), scenes=scenes)
        params = {"model": MODEL, "max_tokens": 8000, "messages": [{"role": "user", "content": prompt}],
                  "output_config": {"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}}}
        with client.messages.stream(**params) as st:
            msg = st.get_final_message()
        job = {"id": f"seo-{code}", "params": params, "parts": []}
        aw.absorb(job, msg, False, "5m")
        if job.get("error"):
            return f"{code} LỖI {job['error']}"
        d = json.loads("".join(b.text for b in msg.content if b.type == "text"))
        ids = [x["id"] for x in tl["scenes"]]
        at = [ids.index(c["scene"]) if c["scene"] in ids else -1 for c in d["chapters"]]
        if not at or at[0] != 0 or -1 in at or at != sorted(set(at)):
            return f"{code} LỖI thứ tự cảnh {at}"
        (OUT / code).mkdir(parents=True, exist_ok=True)
        (OUT / code / "chapters.json").write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        return f"{code} {len(at)} chương | {d['thumb']['big']} / {d['thumb']['small']}"
    for r in ThreadPoolExecutor(6).map(one, codes):
        print(r)


clock = lambda x: f"{int(x) // 60:02d}:{int(x) % 60:02d}"
tag_cost = lambda tags: sum(len(t) + (2 if " " in t else 0) for t in tags) + max(0, len(tags) - 1)  # YouTube tính cả dấu phẩy, nháy


def describe(s, chapters):
    """Mô tả hoàn chỉnh: lời giới thiệu, chương, nhãn AI, nguồn, hashtag. Quá 5.000 byte thì bớt nguồn từ dưới lên."""
    body, _, src = re.sub(r"[<>]", "", s["desc"]).partition("Nguồn chính")
    if not src:
        sys.exit("mô tả thiếu mục Nguồn chính")
    # AI_LINE thay câu ghi AI cũ; bỏ đúng câu đó, giữ mọi chữ khác trong đoạn
    body = re.sub(r"[^.\n]*hỗ trợ của AI[^.\n]*(\.|$)[ ]*(Hình là mô phỏng 3D minh họa\.)?", "", body.strip().strip("*").strip(), flags=re.M)
    body = re.sub(r"\n{3,}", "\n\n", body).strip()
    sources = [l.strip() for l in src.lstrip(":* ").splitlines() if l.strip()]
    for n in range(len(sources), 0, -1):
        d = "\n\n".join([body, "Nội dung:\n" + "\n".join(f"{c['time']} {c['title']}" for c in chapters), AI_LINE,
                         "Nguồn chính:\n" + "\n".join(sources[:n]), " ".join(s["hashtags"])])
        if len(d.encode()) <= DESC_MAX:
            return d, len(sources) - n
    sys.exit("mô tả quá dài")


def build(codes):
    index = []
    for e in aw.load_episodes():
        code, m = e["code"], e["meta"]
        d, tl, s = OUT / code, timeline(code), seo(code)
        s["titles"].insert(0, s["titles"].pop(TITLE_PICK.get(code, 0)))
        plan = json.loads((d / "chapters.json").read_text(encoding="utf-8"))
        start = {x["id"]: x["start"] for x in tl["scenes"]}
        chapters = [{"time": clock(start[c["scene"]]), "seconds": int(start[c["scene"]]), "title": c["title"]} for c in plan["chapters"]]
        write_srt(tl["cues"], d / f"{code}.srt")
        desc, cut = describe(s, chapters)
        tags = list(dict.fromkeys(m["seoKeywords"] + s["tags"]))
        while tag_cost(tags) > TAGS_MAX:
            tags.pop()
        n = int(code[3:])
        item = {
            "code": code, "number": n, "group": m["group"], "country": m["country"], "subject": m["name"],
            "files": {"subtitle": f"{code}.srt", "thumbnail": f"{code}_thumbnail.jpg"},
            "originalTitle": m["title"], "altTitles": s["titles"][1:], "keywords": m["seoKeywords"], "hashtags": s["hashtags"],
            "chapters": chapters, "durationSeconds": round(tl["durationSec"]),
            "youtube": {  # đúng khuôn videos.insert của YouTube Data API v3
                "snippet": {"title": s["titles"][0], "description": desc, "tags": tags, "categoryId": "27",
                            "defaultLanguage": "vi", "defaultAudioLanguage": "vi"},
                "status": {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True,
                           "embeddable": True, "license": "youtube"}},
        }
        (d / f"{code}.json").write_text(json.dumps(item, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        index.append({"code": code, "title": s["titles"][0], "originalTitle": m["title"], "group": m["group"],
                      "durationSeconds": item["durationSeconds"], "subtitle": f"{code}/{code}.srt",
                      "thumbnail": f"{code}/{code}_thumbnail.jpg", "metadata": f"{code}/{code}.json"})
        if cut:
            print(f"{code}: bớt {cut} nguồn cuối cho vừa giới hạn mô tả")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(len(index), "tập")


def thumbs(codes):
    import subprocess
    from shot_audit import timed_path
    for c in codes:
        timed_path(c)
    lots = [codes[i::3] for i in range(3) if codes[i::3]]
    procs = [subprocess.Popen(["node", ROOT / "tools/thumbs.mjs", *lot], cwd=ROOT) for lot in lots]
    sys.exit(max(p.wait() for p in procs))


def check(codes):
    from PIL import Image
    bad, seen = [], {}
    for code in codes:
        d, err = OUT / code, lambda m: bad.append(f"{code}: {m}")
        j = json.loads((d / f"{code}.json").read_text(encoding="utf-8"))
        sn, ch = j["youtube"]["snippet"], j["chapters"]
        if not 0 < len(sn["title"]) <= TITLE_MAX: err("tiêu đề quá dài")
        if sn["title"] in seen: err(f"trùng tiêu đề {seen[sn['title']]}")
        seen[sn["title"]] = code
        if len(sn["description"].encode()) > DESC_MAX: err("mô tả quá dài")
        if re.search(r"[<>]|--:--|\[S\d+\]|\*\*|chưa viết", sn["title"] + sn["description"] + "".join(sn["tags"])): err("còn ký tự lạ hoặc chỗ trống")
        if tag_cost(sn["tags"]) > TAGS_MAX or len(sn["tags"]) < 10: err("thẻ tag")
        if len(j["hashtags"]) != 3: err("hashtag")
        if code != "XTN11" and re.search("hải đăng", json.dumps(j, ensure_ascii=False), re.I): err("lộ tên giọng đọc")
        at = [c["seconds"] for c in ch] + [j["durationSeconds"]]
        if at[0] != 0 or len(ch) < 3 or min(b - a for a, b in zip(at, at[1:])) < 10: err(f"chương phải bắt đầu 00:00 và dài từ 10 giây: {at}")
        cues = re.findall(r"(\d\d):(\d\d):(\d\d),(\d{3}) --> (\d\d):(\d\d):(\d\d),(\d{3})\n(.+)", (d / f"{code}.srt").read_text(encoding="utf-8"))
        t = [(int(a) * 3600 + int(b) * 60 + int(c) + int(x) / 1000, int(e) * 3600 + int(f) * 60 + int(g) + int(y) / 1000) for a, b, c, x, e, f, g, y, _ in cues]
        want = timeline(code)["cues"]
        if len(t) != len(want) or any(abs(p[0] - q["start"]) > .002 or abs(p[1] - q["end"]) > .002 or r[8] != q["text"] for p, q, r in zip(t, want, cues)): err("phụ đề lệch lời thoại")
        if any(b <= a for a, b in t) or any(p[1] > q[0] + .002 for p, q in zip(t, t[1:])): err("phụ đề chồng nhau")
        th = d / f"{code}_thumbnail.jpg"
        if not th.exists(): err("thiếu ảnh bìa")
        elif Image.open(th).size != (1280, 720) or th.stat().st_size > 2_000_000: err("ảnh bìa sai cỡ")
    print("\n".join(bad) or f"ĐẠT: {len(codes)} tập")
    sys.exit(bool(bad))


if __name__ == "__main__":
    cmd, codes = sys.argv[1], sys.argv[2:] or [f"XTN{i:02d}" for i in range(1, 56)]
    globals()[cmd](codes)
