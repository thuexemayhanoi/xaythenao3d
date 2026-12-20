#!/usr/bin/env python3
"""Viết phần chữ của tập bằng Claude API: sources.md (có web search) → script.md + seo.md.

    python3 tools/api_write.py --ep XTN01 --dry-run        # ước tính token và chi phí, không gửi gì
    python3 tools/api_write.py --ep XTN01                  # chạy thử 1 tập (gọi trực tiếp, có fallback khi bị từ chối)
    python3 tools/api_write.py --priority A                # 10 tập ưu tiên A qua Message Batches (rẻ 50%)
    python3 tools/api_write.py --all                       # cả 55 tập qua Message Batches

Khóa API: biến ANTHROPIC_API_KEY, hoặc dòng ANTHROPIC_API_KEY=... trong file .env ở gốc repo (.env không commit).
Thứ tự mỗi tập: nguồn trước (web search, mỗi con số một dòng [Sx] kèm link), rồi kịch bản dựa trên đúng bảng nguồn đó.
Kịch bản được kiểm bằng tools/script_check.py; còn lỗi thì gửi lại cho model sửa một lượt.
Tập đạt: ghi episodes/<Mã>/, đặt Trạng thái = "Kịch bản" trong Excel, commit cả lô.
"""
import argparse, json, os, re, subprocess, sys, time
from datetime import datetime, timezone
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).resolve().parent))
from excel_sync import SHEET, XLSX, read_rows, sync, to_meta  # noqa: E402
from script_check import check_script, source_ids  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
LOG = ROOT / "logs" / "api_usage.jsonl"
DEFAULT_MODEL = "claude-sonnet-5-5"
# $ per million tokens: input, output, cache read. Cache write = input x1.25 (5 phút) / x2 (1 giờ). Batches: -50%.
PRICES = {"claude-sonnet-5-5": (2.0, 10.0, 0.10), "claude-opus-5-5": (4.0, 20.0, 0.20),
          "claude-haiku-5-5": (0.10, 0.50, 0.01), "claude-fable-5-2": (8.0, 40.0, 0.20)}
SEARCH_USD = 10 / 1000  # web search: $10 per 1.000 lượt
WEB_SEARCH = {"type": "web_search_20260318", "name": "web_search", "max_uses": 10}
FALLBACK_BETA = "server-side-fallback-2026-07-01"
MAX_TOKENS = {"sources": 48000, "script": 48000}  # the search loop (queries, filtering code) counts as output too
FILE_RE = re.compile(r"<<<FILE ([\w.]+)>>>\s*\n(.*?)\n\s*<<<END>>>", re.S)

GUIDE = """Bạn là biên kịch và người kiểm chứng của kênh YouTube tiếng Việt "Xây Thế Nào 3D".
Kênh làm phim mô phỏng 3D giải thích cách xây các siêu công trình, mỗi tập 12–15 phút, khán giả là người Việt.
Hình ảnh kiểu Jared Owen: mô hình 3D sạch, màu tươi, mặt cắt, máy quay bay quanh công trình đang mọc lên.
Cách kể kiểu The B1M: mở bằng một câu hỏi gây tò mò, giữa tập có "góc tiền bạc" (ai trả tiền, tốn bao nhiêu, nuôi ai), kết bằng một con số ấn tượng.

QUY TẮC CHÍNH XÁC (bắt buộc)
- Mọi con số (kích thước, khối lượng, số người, tiền, năm, thời gian, tỉ lệ) phải có trong bảng nguồn sources.md với mã [S1], [S2]...
- Chỉ dùng dữ kiện tìm thấy trong kết quả web search. Không bịa số, không bịa đường link. Link phải là URL thật lấy từ kết quả tìm kiếm.
- Ưu tiên nguồn đáng tin: bách khoa toàn thư (Britannica), trang học thuật, bảo tàng, cơ quan nhà nước, chủ đầu tư, báo lớn (BBC, Reuters, VnExpress, Tuổi Trẻ, Báo Chính phủ...). Wikipedia chỉ để định hướng, cố tìm nguồn gốc nó dẫn.
- Khi các nguồn lệch nhau hoặc chỉ là ước tính: ghi rõ trong cột độ tin cậy, và kịch bản phải nói "khoảng", "ước tính", "theo ...".
- Giả thuyết (ví dụ cách người xưa vận chuyển đá) phải được nói là giả thuyết.
- Phép tính tự làm (ví dụ tỉ lệ thể tích) được phép nếu ghi "Tính từ [Sx]" trong cột nguồn.
- Nhóm "Siêu dự án Việt Nam": dự án có thể chưa xong; nói rõ phần nào là kế hoạch, phần nào đã làm; hình là "mô phỏng minh họa".
- Chủ quyền: dùng "Biển Đông"; quần đảo Hoàng Sa và Trường Sa thuộc Việt Nam.

ĐỊNH DẠNG sources.md
# Nguồn kiểm chứng · <Mã> <Công trình>

Cần kiểm chứng (từ Excel): **<nội dung cột Cần kiểm chứng>** → <kết luận ngắn: đúng / ước tính / sai, theo [Sx]>

| Mã | Con số / dữ kiện | Giá trị dùng | Nguồn | Ghi chú độ tin cậy |
|---|---|---|---|---|
| S1 | <dữ kiện> | <giá trị viết như sẽ đọc> | <Tên trang, "Tiêu đề bài" https://...> | <đồng thuận / ước tính / có tranh luận, lệch bao nhiêu> |
Mỗi con số một dòng. Dòng nào cũng phải có ít nhất một URL đầy đủ (https://...) ngay trong dòng đó, kể cả khi trùng link với dòng khác; không viết "link S3" hay "như trên" (chỉ dòng phép tính ghi "Tính từ [Sx]" được không có URL). Dữ kiện không phải con số nhưng quan trọng (giả thuyết, vật liệu) cũng được một dòng, cột giá trị ghi "(không phải con số)".

ĐỊNH DẠNG script.md (lời dẫn hiện thành chữ trên màn hình; phim KHÔNG có giọng đọc máy, có thể có người thật đọc lại)
// <Mã> · <Tiêu đề> · lời dẫn

# Cảnh hook
// Hình: <cảnh 3D cần dựng: công trình ở tiến độ bao nhiêu %, máy quay làm gì, chữ/số hiện trên hình>
<lời dẫn, mỗi câu một dòng>

# Cảnh <id tiếp theo>
...
Luật định dạng:
- "# Cảnh <id>" mở một cảnh. id chỉ gồm chữ thường không dấu, số, "-" hoặc "_", không trùng. Cảnh đầu là "hook", cảnh cuối là "outro", có một cảnh "money" (góc tiền bạc) ở khoảng giữa tập (45–65% thời lượng).
- Ngay dưới mỗi "# Cảnh" là một dòng "// Hình: ..." mô tả hình 3D. Dòng bắt đầu bằng // không hiện lên phim.
- Nếu danh sách shot có sẵn được cung cấp, dùng lại đúng id đó cho cảnh có nội dung khớp; cảnh mới đặt id mới.
- Mọi câu có con số phải mang mã nguồn ngay sau con số hoặc cuối câu, ví dụ: "Mỗi khối nặng trung bình khoảng 2,5 tấn [S2]." Mã phải có trong sources.md.
- Viết số bằng chữ số theo cách viết Việt Nam để người xem đọc nhanh: "2,3 triệu khối", "146,6 m", "năm 2026", "khoảng năm 2550 trước Công nguyên", "4,2 tỷ USD". Đơn vị thông dụng được viết tắt (m, km, m³, tấn, USD, %).
- Tên riêng nước ngoài giữ cách viết gốc (Giza, Khufu, Millau), không phiên âm kiểu "Ghi-za".

PHONG CÁCH LỜI DẪN (người xem đọc bằng mắt trong lúc xem hình)
- Giọng kể chuyện tự nhiên, xưng "chúng ta" khi cần, câu ngắn 6–20 từ (tối đa khoảng 95 ký tự), mỗi câu một ý. Ít rào đón: mỗi ý chỉ nói "ước tính"/"giả thuyết" một lần, không lặp ở mọi câu. Không sáo rỗng ("vô cùng", "tuyệt vời", "hãy cùng khám phá").
- Hook (30–45 giây): mở bằng con số hoặc hình ảnh mạnh nhất, đặt câu hỏi của tiêu đề, hứa câu trả lời.
- Thân bài đi theo trình tự thi công: chuẩn bị mặt bằng → móng/nền → kết cấu chính lớp nào trước lớp nào sau → hoàn thiện. Mỗi giai đoạn giải thích VÌ SAO làm như vậy, gắn với hình 3D (mặt cắt, cận cảnh, công trình mọc lên).
- Góc tiền bạc: ai trả tiền, tốn bao nhiêu (quy đổi dễ hiểu nếu có nguồn), ai được nuôi, ai được lợi.
- Outro (30–45 giây): tóm lại bằng một con số ấn tượng nhất, câu kết gợi nghĩ, một câu mời đăng ký kênh ngắn gọn.
- Độ dài: 2.300–2.800 âm tiết lời dẫn (khoảng 12–15 phút khi hiện chữ ở tốc độ đọc 17 ký tự/giây), 22–32 cảnh, mỗi cảnh 20–45 giây.

ĐỊNH DẠNG seo.md
# SEO · <Mã>
## Tiêu đề (3 phương án, mỗi cái ≤ 70 ký tự, chứa từ khóa chính)
## Mô tả (2 dòng đầu là hook; 150–300 từ; có dòng "Lời dẫn được soạn với sự hỗ trợ của AI, mọi con số có nguồn ở cuối mô tả; hình là mô phỏng 3D minh họa."; cuối mô tả liệt kê nguồn chính kèm link)
## Chương (mỗi cảnh lớn một dòng "[--:--] Tên chương"; mốc thời gian điền sau khi có giọng đọc)
## Thẻ tag (15–25 thẻ, cách nhau dấu phẩy)
## Hashtag (3 cái)

CÁCH TRẢ KẾT QUẢ
Mỗi file nằm giữa hai dòng đánh dấu, không bọc trong ```:
<<<FILE ten_file>>>
nội dung
<<<END>>>
Ngoài các khối file, chỉ viết tối đa vài dòng ghi chú."""

STAGE_SYSTEM = {
    "sources": "\n\nNHIỆM VỤ LẦN NÀY: tìm và kiểm chứng nguồn bằng công cụ web_search, rồi trả đúng một file sources.md.",
    "script": "\n\nNHIỆM VỤ LẦN NÀY: viết script.md và seo.md, chỉ dùng con số có trong sources.md được cung cấp. Không cần tìm thêm nguồn.",
}


def load_env():
    env = ROOT / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            m = re.match(r"\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$", line)
            if m and not line.lstrip().startswith("#"):
                os.environ.setdefault(m.group(1), m.group(2).strip("'\""))


def log(msg):
    print(f"[api_write] {msg}", flush=True)


# ─────────────────────────── episode context ───────────────────────────
def load_episodes(codes=None, priority=None):
    ws = openpyxl.load_workbook(XLSX, read_only=True)[SHEET]
    out = []
    for v, _ in read_rows(ws):
        meta = to_meta(v)
        if (codes and meta["code"] not in codes) or (priority and meta["priority"] != priority):
            continue
        d = ROOT / "episodes" / meta["code"]
        ep = json.loads((d / "episode.json").read_text(encoding="utf-8"))
        out.append({"code": meta["code"], "meta": meta, "ep": ep, "dir": d})
    if codes and len(out) != len(codes):
        sys.exit(f"Không thấy trong Excel: {sorted(set(codes) - {e['code'] for e in out})}")
    return out


def shot_summary(shot):
    ov = "; ".join(o.get("text") or o.get("value") or o.get("caption") or "" for o in shot.get("overlays", []))
    cam = shot.get("camera", {}).get("preset", "")
    return f"- {shot['id']}: máy quay {cam}, tiến độ thi công {shot.get('progress', [1, 1])}" + (f", chữ trên hình: {ov}" if ov else "")


def context(e):
    m = e["meta"]
    lines = [
        f"Mã: {m['code']} (ưu tiên {m['priority']})", f"Nhóm: {m['group']}", f"Công trình: {m['name']}",
        f"Quốc gia: {m['country']}", f"Tiêu đề video: {m['title']}", f"Góc tiền bạc: {m['moneyAngle']}",
        f"Từ khóa SEO: {', '.join(m['seoKeywords'])}",
        f"Thời lượng: {'–'.join(map(str, m['durationMin'] or [12, 15]))} phút", f"Cần kiểm chứng: {m['verify']}",
    ]
    if m.get("illustrative"):
        lines.append("Tập nhóm Siêu dự án Việt Nam: mọi hình là mô phỏng minh họa.")
    b = e["ep"].get("building")
    lines.append("Mô hình 3D đã có: " + (json.dumps(b, ensure_ascii=False) if b else "chưa dựng"))
    shots = e["ep"].get("shots") or []
    lines.append("Danh sách shot có sẵn:\n" + ("\n".join(shot_summary(s) for s in shots) if shots else "(chưa có)"))
    return "THÔNG TIN TẬP (từ Excel và episode.json)\n" + "\n".join(lines)


def sources_prompt(e):
    old = (e["dir"] / "sources.md").read_text(encoding="utf-8")
    p = context(e) + "\n\nViết sources.md cho tập này. Tìm nguồn cho mọi con số một tập 12–15 phút sẽ cần (thường 15–30 dòng):"
    p += " kích thước, vật liệu, số lượng, nhân lực, thời gian, chi phí, kỷ lục, và trước hết là nội dung cột Cần kiểm chứng."
    if source_ids(old):
        p += ("\n\nĐã có bảng nguồn dưới đây. Giữ nguyên mã của các dòng còn đúng (kịch bản cũ đang dùng các mã này),"
              " sửa dòng sai, rồi thêm dòng mới với mã tiếp theo.\n\n" + old)
    return p


SYL_PER_MIN = 187  # đo trên các kịch bản đã đạt (hiện chữ 17 ký tự/giây)


def script_prompt(e, sources):
    lo, hi = e["meta"]["durationMin"] or (12, 15)
    target = lo + 0.6 * (hi - lo)  # nhắm cao hơn mức tối thiểu: model hay viết ngắn
    return (context(e) + "\n\nBẢNG NGUỒN ĐÃ KIỂM CHỨNG (sources.md):\n\n" + sources +
            f"\n\nViết script.md (kịch bản đọc đầy đủ {lo}–{hi} phút) và seo.md cho tập này."
            f" Độ dài cho tập này (thay cho mức chung trong hướng dẫn): khoảng {round(target * SYL_PER_MIN, -1):.0f} âm tiết lời dẫn,"
            f" không dưới {round((lo + 0.3) * SYL_PER_MIN, -1):.0f} âm tiết.")


def request(model, stage, prompt, ttl):
    params = {
        "model": model, "max_tokens": MAX_TOKENS[stage],
        "system": [{"type": "text", "text": GUIDE + STAGE_SYSTEM[stage], "cache_control": {"type": "ephemeral", "ttl": ttl}}],
        "messages": [{"role": "user", "content": prompt}],
    }
    if stage == "sources":
        params["tools"] = [WEB_SEARCH]
    else:  # writing from a checked table needs less deliberation; medium effort keeps 55 episodes inside the budget
        params["output_config"] = {"effort": "medium"}
    return params


# ─────────────────────────── calling the API ───────────────────────────
def dump(content):
    return [b.model_dump(mode="json", exclude_none=True) for b in content]


def cost(usage, model, batch, ttl):
    pin, pout, pread = PRICES.get(model, PRICES[DEFAULT_MODEL])
    u = usage
    cw = getattr(u, "cache_creation_input_tokens", 0) or 0
    cr = getattr(u, "cache_read_input_tokens", 0) or 0
    tok = (u.input_tokens * pin + cw * pin * (2 if ttl == "1h" else 1.25) + cr * pread + u.output_tokens * pout) / 1e6
    searches = getattr(getattr(u, "server_tool_use", None), "web_search_requests", 0) or 0
    return tok * (0.5 if batch else 1) + searches * SEARCH_USD, searches


def record(job, msg, batch, ttl):
    usd, searches = cost(msg.usage, job["params"]["model"], batch, ttl)
    job["usd"] = job.get("usd", 0) + usd
    entry = {"time": datetime.now(timezone.utc).isoformat(timespec="seconds"), "id": job["id"], "model": msg.model,
             "batch": batch, "stop": msg.stop_reason, "input": msg.usage.input_tokens, "output": msg.usage.output_tokens,
             "cache_write": msg.usage.cache_creation_input_tokens, "cache_read": msg.usage.cache_read_input_tokens,
             "searches": searches, "usd": round(usd, 4)}
    LOG.parent.mkdir(exist_ok=True)
    with LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


def absorb(job, msg, batch, ttl):
    """Store one response. Returns True when the job needs another round (pause_turn)."""
    record(job, msg, batch, ttl)
    job["parts"].append(msg)
    if getattr(msg, "container", None):
        job["params"]["container"] = msg.container.id
    if msg.stop_reason == "pause_turn" and len(job["parts"]) < 6:
        job["params"]["messages"].append({"role": "assistant", "content": dump(msg.content)})
        return True
    if msg.stop_reason not in ("end_turn", "stop_sequence"):
        job["error"] = f"dừng bất thường: {msg.stop_reason}" + (f" ({getattr(msg, 'stop_details', None)})" if msg.stop_reason == "refusal" else "")
    return False


# Ngân sách cả dự án (đô la Mỹ, theo logs/api_usage.jsonl). Gần hết thì dừng trước khi gửi, để người dùng quyết.
BUDGET = float(os.environ.get("XTN_API_BUDGET", "60"))
RESERVE = 3.0       # dừng khi còn dưới mức này
PER_JOB = 0.30      # ước tính rộng tay cho một yêu cầu


def spent():
    return sum(json.loads(l).get("usd", 0) for l in LOG.read_text(encoding="utf-8").splitlines() if l.strip()) if LOG.exists() else 0.0


def budget_check(n):
    used = spent()
    need = n * PER_JOB
    if used + need > BUDGET - RESERVE:
        sys.exit(f"[api_write] DỪNG: ngân sách API sắp hết: đã tiêu ${used:.2f} / ${BUDGET:.0f}, lô {n} yêu cầu cần ~${need:.2f}. "
                 f"Báo người dùng trước khi chạy tiếp (đặt XTN_API_BUDGET nếu được cấp thêm).")
    log(f"ngân sách: đã tiêu ${used:.2f} / ${BUDGET:.0f}, lô này ~${need:.2f}")


def run_direct(client, jobs, ttl):
    budget_check(len(jobs))
    for job in jobs:
        log(f"{job['id']}: gửi trực tiếp")
        while True:
            with client.beta.messages.stream(**job["params"], betas=[FALLBACK_BETA], fallbacks="default") as s:
                msg = s.get_final_message()
            if not absorb(job, msg, False, ttl):
                break
        log(f"{job['id']}: xong, ${job['usd']:.3f}" + (f", LỖI {job['error']}" if job.get("error") else ""))


def run_batch(client, jobs, ttl):
    pending = list(jobs)
    # XTN_RESUME_BATCH=msgbatch_...: lấy kết quả một batch đã gửi (tiến trình trước bị dừng) thay vì trả tiền gửi lại.
    resume = os.environ.pop("XTN_RESUME_BATCH", "")
    while pending:
        if resume:
            batch, resume = client.messages.batches.retrieve(resume), ""
            log(f"batch {batch.id}: nối lại kết quả đã gửi")
        else:
            budget_check(len(pending))
            batch = client.messages.batches.create(requests=[{"custom_id": j["id"], "params": j["params"]} for j in pending])
            log(f"batch {batch.id}: {len(pending)} yêu cầu, đang chờ (thường dưới 1 giờ)")
        while (batch := client.messages.batches.retrieve(batch.id)).processing_status != "ended":
            time.sleep(30)
        by_id = {j["id"]: j for j in pending}
        pending = []
        for r in client.messages.batches.results(batch.id):
            job = by_id[r.custom_id]
            if r.result.type == "succeeded":
                if absorb(job, r.result.message, True, ttl):
                    pending.append(job)
            else:
                job["error"] = f"batch {r.result.type}" + (f": {r.result.error.error.message}" if r.result.type == "errored" else "")
        log(f"batch {batch.id} xong" + (f", {len(pending)} yêu cầu cần chạy tiếp (pause_turn)" if pending else ""))


def text_of(job, since=0):
    return "".join(b.text for m in job["parts"][since:] for b in m.content if b.type == "text")


def files_of(text):
    return {name: body.strip().strip("`").strip() + "\n" for name, body in FILE_RE.findall(text)}


def save_raw(job):
    """Keep the model's full text for every job, so a failed run can be read instead of paid for again."""
    d = ROOT / "build" / "api"
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{job['id']}.md").write_text(text_of(job), encoding="utf-8")


def search_urls(job):
    """Every URL that appeared in a web search result of this job."""
    seen = [b.model_dump(mode="json")["citations"] if b.type == "text" else b.model_dump(mode="json")
            for m in job["parts"] for b in m.content]  # text the model wrote itself does not count, its citations do
    blob = json.dumps(seen, ensure_ascii=False)
    return set(re.findall(r"https?://[^\s\"'\\)<>]+", blob))


# ─────────────────────────── pipeline ───────────────────────────
def check_sources_md(text, job):
    errors, warns = [], []
    rows = [r for r in text.splitlines() if re.match(r"^\| S\d+ \|", r)]
    if len(rows) < 8:
        errors.append(f"bảng nguồn chỉ có {len(rows)} dòng")
    seen = search_urls(job)
    for r in rows:
        sid = r.split("|")[1].strip()
        urls = re.findall(r"https?://[^\s|)]+", r)
        if not urls and "tính từ" not in r.lower():
            errors.append(f"{sid}: không có URL đầy đủ ngay trong dòng (kể cả khi trùng link dòng khác)")
        for u in urls:
            if seen and u.rstrip(".,;") not in seen and not any(s.startswith(u.rstrip(".,;/")) for s in seen):
                warns.append(f"{sid}: link không thấy trong kết quả tìm kiếm của lần chạy này: {u}")
    return errors, warns


def with_fix(client, jobs, run, ttl, check, names):
    """Run the jobs and check each answer; send the errors back once in the same conversation, then check again."""
    run(client, jobs, ttl)
    fix = []
    for j in jobs:
        j["files"] = files_of(text_of(j))
        j["result"] = check(j, j["files"])
        if j["result"][0] and not j.get("error") and names[0] in j["files"]:
            j["fix_from"] = len(j["parts"])
            j["params"]["messages"] += [
                {"role": "assistant", "content": dump(j["parts"][-1].content)},
                {"role": "user", "content": f"Kiểm tra tự động báo lỗi, hãy sửa hết rồi trả lại đầy đủ {' và '.join(names)}:\n- "
                                            + "\n- ".join(j["result"][0])}]
            fix.append(j)
    if fix:
        log(f"{len(fix)} yêu cầu cần sửa lượt hai: {', '.join(j['id'] for j in fix)}")
        run(client, fix, ttl)
        for j in fix:
            new = files_of(text_of(j, j["fix_from"]))
            if names[0] in new:  # a fix round that lost the file keeps the first draft
                j["files"] = {**j["files"], **new}
                j["result"] = check(j, j["files"])
    for j in jobs:
        save_raw(j)


def write_episodes(client, eps, model, batch, force, script_only=False):
    ttl = "1h" if batch else "5m"
    run = run_batch if batch else run_direct
    report = {e["code"]: {"errors": [], "warns": []} for e in eps}
    todo, reuse = [], []
    for e in eps:
        script = (e["dir"] / "script.md").read_text(encoding="utf-8")
        src = (e["dir"] / "sources.md").read_text(encoding="utf-8")
        has_src = len(re.findall(r"^\| S\d+", src, re.M)) >= 5
        if "(chưa viết)" not in script and not force:
            if not has_src or not check_script(script, src, tuple(e["meta"]["durationMin"] or (12, 15)))[0]:
                log(f"{e['code']}: script.md đã đạt, bỏ qua (dùng --force để viết lại)")
                report.pop(e["code"])
                continue
            log(f"{e['code']}: script.md chưa đạt, viết lại kịch bản trên sources.md đã có")
            reuse.append((e, src))
            continue
        if has_src and not force:  # nguồn đã có (lần chạy trước dừng giữa chừng): chỉ viết kịch bản, không tìm nguồn lại
            log(f"{e['code']}: dùng sources.md đã có, chỉ viết kịch bản")
            reuse.append((e, src))
            continue
        todo.append(e)

    def check_src(j, files):
        if j.get("error") or "sources.md" not in files:
            return [j.get("error") or "không thấy khối <<<FILE sources.md>>> trong kết quả"], [], None
        errs, warns = check_sources_md(files["sources.md"], j)
        return [f"sources.md: {x}" for x in errs], warns, None

    def check_scr(j, files):
        if j.get("error") or "script.md" not in files:
            return [j.get("error") or "không thấy khối <<<FILE script.md>>> trong kết quả"], [], None
        errs, st = check_script(files["script.md"], j["src"], tuple(j["e"]["meta"]["durationMin"] or (12, 15)))
        return errs, [], st

    # 1. Nguồn trước (web search). --script-only dùng lại sources.md đã có.
    if script_only:
        todo, ok = [], [(e, (e["dir"] / "sources.md").read_text(encoding="utf-8")) for e in todo]
    jobs = [{"id": f"{e['code']}-sources", "e": e, "parts": [], "params": request(model, "sources", sources_prompt(e), ttl)}
            for e in todo]
    if jobs:
        with_fix(client, jobs, run, ttl, check_src, ["sources.md"])
    if not script_only:
        ok = list(reuse)
    for j in jobs:
        rep = report[j["e"]["code"]]
        rep["usd"] = j.get("usd", 0)
        errs, warns, _ = j["result"]
        rep["errors"] += errs
        rep["warns"] += warns
        if "sources.md" in j["files"]:
            (j["e"]["dir"] / "sources.md").write_text(j["files"]["sources.md"], encoding="utf-8")
        if not errs:
            ok.append((j["e"], j["files"]["sources.md"]))

    # 2. Kịch bản + SEO, chỉ dùng số trong bảng nguồn vừa viết.
    jobs = [{"id": f"{e['code']}-script", "e": e, "src": src, "parts": [], "params": request(model, "script", script_prompt(e, src), ttl)}
            for e, src in ok]
    if jobs:
        with_fix(client, jobs, run, ttl, check_scr, ["script.md", "seo.md"])
    passed = []
    for j in jobs:
        code = j["e"]["code"]
        rep = report[code]
        errs, _, st = j["result"]
        rep["errors"] += errs
        rep["usd"] = rep.get("usd", 0) + j.get("usd", 0)
        if st:
            rep["stats"] = st
        for name in ("script.md", "seo.md"):
            if name in j["files"]:
                (j["e"]["dir"] / name).write_text(j["files"][name], encoding="utf-8")
        if not errs:
            passed.append(code)
    return report, passed


def set_status(codes, status):
    wb = openpyxl.load_workbook(XLSX)
    rows = list(read_rows(wb[SHEET]))
    for v, cell in rows:
        if v["code"] in codes:
            cell.value = status
    wb.save(XLSX)
    sync(list(read_rows(openpyxl.load_workbook(XLSX)[SHEET])))


def commit(codes, model):
    paths = [str(ROOT / "episodes" / c) for c in codes] + [str(XLSX), str(LOG)]
    subprocess.run(["git", "add", "--"] + paths, cwd=ROOT, check=True)
    msg = (f"Kịch bản qua Claude API ({model}): {', '.join(codes)}\n\n"
           "Viết bằng tools/api_write.py: sources.md (web search) → script.md + seo.md, đã qua script_check.\n")
    subprocess.run(["git", "commit", "-q", "-m", msg], cwd=ROOT, check=True)
    log(f"đã commit {len(codes)} tập")


# ─────────────────────────── dry run ───────────────────────────
def estimate(client, eps, model):
    """Cost before sending anything, modelled on the measured XTN01 run (logs/api_usage.jsonl): sources ~10 searches,
    ~55k tokens written to cache, ~350k read back by the server-side search loop, ~28k output; script ~46k output
    (mostly thinking); a fix round (~60k in, ~20k out) for half of the episodes."""
    pin, pout, pread = PRICES.get(model, PRICES[DEFAULT_MODEL])
    S, CW, CR, OUT_SRC, OUT_SCRIPT, SRC_TOKENS, FIX_IN, FIX_OUT = 10, 55000, 350000, 28000, 46000, 10000, 60000, 20000
    full = cached = out = 0
    for e in eps:
        p1 = request(model, "sources", sources_prompt(e), "5m")
        p2 = request(model, "script", script_prompt(e, "x"), "5m")
        try:
            b1 = client.messages.count_tokens(**{k: p1[k] for k in ("model", "system", "messages", "tools")}).input_tokens
            b2 = client.messages.count_tokens(**{k: p2[k] for k in ("model", "system", "messages")}).input_tokens
        except Exception as ex:  # offline: Vietnamese runs ~2.5 characters per token
            log(f"không đếm được token qua API ({type(ex).__name__}), ước theo số ký tự")
            b1 = len(json.dumps(p1, ensure_ascii=False)) // 2.5
            b2 = len(json.dumps(p2, ensure_ascii=False)) // 2.5
        full += b1 + b2 + SRC_TOKENS + FIX_IN / 2
        cached += CR
        out += OUT_SRC + OUT_SCRIPT + FIX_OUT / 2
    n = len(eps)
    direct = (full * pin + n * CW * pin * 1.25 + cached * pread + out * pout) / 1e6
    batch = (full * pin + n * CW * pin * 2 + cached * pread + out * pout) / 2e6
    search = n * S * SEARCH_USD
    print(f"\nƯỚC TÍNH cho {n} tập, model {model} (giả định ~{S} lượt tìm kiếm/tập):")
    print(f"  token vào ≈ {(full + n * CW + cached) / 1e3:,.0f}k (phần lớn đọc từ cache), token ra (gồm suy nghĩ) ≈ {out / 1e3:,.0f}k")
    print(f"  gọi trực tiếp ≈ ${direct + search:.2f}   qua Batches ≈ ${batch + search:.2f}   (web search ${search:.2f}, không giảm giá)")
    print(f"  mỗi tập ≈ ${(direct + search) / n:.2f} trực tiếp, ${(batch + search) / n:.2f} batch.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    g = ap.add_mutually_exclusive_group(required=True)
    g.add_argument("--ep", help="mã tập, nhiều mã cách nhau dấu phẩy (XTN01,XTN02)")
    g.add_argument("--priority", help="mọi tập có Ưu tiên này trong Excel (A, B...)")
    g.add_argument("--all", action="store_true", help="cả 55 tập")
    ap.add_argument("--model", default=DEFAULT_MODEL)
    ap.add_argument("--dry-run", action="store_true", help="chỉ in ước tính token và chi phí")
    ap.add_argument("--batch", action="store_true", help="dùng Message Batches kể cả khi chỉ 1 tập")
    ap.add_argument("--force", action="store_true", help="viết lại cả tập đã có script.md")
    ap.add_argument("--script-only", action="store_true", help="giữ sources.md đã có, chỉ viết lại script.md + seo.md (cần --force)")
    ap.add_argument("--no-commit", action="store_true")
    a = ap.parse_args()

    load_env()
    if not os.environ.get("ANTHROPIC_API_KEY"):
        sys.exit("Thiếu ANTHROPIC_API_KEY (đặt biến môi trường hoặc ghi vào file .env ở gốc repo).")
    import anthropic
    client = anthropic.Anthropic(max_retries=4, timeout=1800)

    eps = load_episodes(codes=a.ep.split(",") if a.ep else None, priority=a.priority)
    if not eps:
        sys.exit("Không có tập nào khớp.")
    if a.dry_run:
        estimate(client, eps, a.model)
        return
    batch = a.batch or len(eps) > 1
    report, passed = write_episodes(client, eps, a.model, batch, a.force, a.script_only)

    total = sum(r.get("usd", 0) for r in report.values())
    for code, r in report.items():
        st = r.get("stats")
        info = f"{len(st['scenes'])} cảnh, {st['syllables']} âm tiết, ~{st['seconds'] / 60:.1f} phút" if st else ""
        log(f"{code}: {'ĐẠT' if code in passed else 'CHƯA ĐẠT'} {info} (${r.get('usd', 0):.3f})")
        for x in r["errors"]:
            log(f"  lỗi: {x}")
        for x in r["warns"]:
            log(f"  cảnh báo: {x}")
    log(f"tổng chi phí lần chạy này ≈ ${total:.3f} (chi tiết: {LOG.relative_to(ROOT)})")
    if passed:
        set_status(passed, "Kịch bản")
        log(f"Excel: Trạng thái = Kịch bản cho {', '.join(passed)}")
        if not a.no_commit:
            commit(passed, a.model)
    sys.exit(0 if len(passed) == len(report) else 2)


if __name__ == "__main__":
    main()
