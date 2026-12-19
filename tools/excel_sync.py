"""Excel -> episodes/<Mã>/. The Excel plan is the source of truth for episode metadata.

python3 tools/excel_sync.py                      # create missing episode folders, refresh "meta" in every episode.json
python3 tools/excel_sync.py --status XTN01 "Đang dựng"   # write the Trạng thái column for one episode

Never overwrites script.md / sources.md / the non-meta parts of episode.json once they exist.
"""
import argparse
import json
import re
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
XLSX = ROOT / "Xay The Nao 3D - 55 video dai.xlsx"
SHEET = "55 video dài"
STATUSES = ["Chưa làm", "Kịch bản", "Đang dựng", "Đã đăng"]
COLS = {  # Excel header -> meta key
    "Mã": "code", "Ưu tiên": "priority", "Nhóm": "group", "Công trình": "name", "Quốc gia": "country",
    "Tiêu đề video": "title", "Góc tiền bạc": "moneyAngle", "Ý tưởng Shorts cắt ra": "shortsIdea",
    "Từ khóa SEO": "seoKeywords", "Thời lượng (phút)": "durationMin", "Trạng thái": "status",
    "Cần kiểm chứng": "verify",
}


def read_rows(ws):
    header = [c.value for c in ws[1]]
    missing = [h for h in COLS if h not in header]
    if missing:
        raise SystemExit(f"Excel thiếu cột: {missing}")
    for row in ws.iter_rows(min_row=2):
        vals = {COLS[h]: row[i].value for i, h in enumerate(header) if h in COLS}
        if vals.get("code"):
            yield vals, row[header.index("Trạng thái")]


def to_meta(v):
    meta = dict(v)
    meta["seoKeywords"] = [k.strip() for k in str(v["seoKeywords"] or "").split(",") if k.strip()]
    nums = [int(n) for n in re.findall(r"\d+", str(v["durationMin"] or ""))]
    meta["durationMin"] = nums[:2] if nums else None
    meta["illustrative"] = v["group"] == "Siêu dự án Việt Nam"  # must carry the "Mô phỏng minh họa" label
    return meta


SCRIPT_TMPL = """# {code} · {title}

> Công trình: {name} ({country}) · Thời lượng mục tiêu: {dur} phút
> Mọi con số phải có mã nguồn [Sx] trỏ tới sources.md.

## Mở đầu: câu hỏi
(chưa viết)

## Phần 1
## Góc tiền bạc: {moneyAngle}
## Kết: con số ấn tượng
"""

SOURCES_TMPL = """# Nguồn kiểm chứng · {code} {name}

Cần kiểm chứng (từ Excel): **{verify}**

| Mã | Con số / dữ kiện trong kịch bản | Giá trị dùng | Nguồn | Ghi chú độ tin cậy |
|---|---|---|---|---|
"""


def sync(rows):
    created = 0
    for v, _ in rows:
        meta = to_meta(v)
        d = ROOT / "episodes" / meta["code"]
        d.mkdir(parents=True, exist_ok=True)
        ej = d / "episode.json"
        data = json.loads(ej.read_text("utf-8")) if ej.exists() else {"building": None, "props": [], "shots": []}
        if not ej.exists():
            created += 1
        data = {"meta": meta, **{k: x for k, x in data.items() if k != "meta"}}
        ej.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", "utf-8")
        fmt = {**meta, "dur": "–".join(map(str, meta["durationMin"] or []))}
        for name, tmpl in (("script.md", SCRIPT_TMPL), ("sources.md", SOURCES_TMPL)):
            if not (d / name).exists():
                (d / name).write_text(tmpl.format(**fmt), "utf-8")
    return created


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--status", nargs=2, metavar=("MÃ", "TRẠNG_THÁI"))
    a = ap.parse_args()
    wb = openpyxl.load_workbook(XLSX)
    ws = wb[SHEET]
    rows = list(read_rows(ws))
    if a.status:
        code, status = a.status
        if status not in STATUSES:
            raise SystemExit(f"Trạng thái phải là một trong {STATUSES}")
        cell = next((c for v, c in rows if v["code"] == code), None)
        if cell is None:
            raise SystemExit(f"Không có mã {code} trong Excel")
        cell.value = status
        wb.save(XLSX)
        rows = list(read_rows(wb[SHEET]))
        print(f"{code}: Trạng thái = {status}")
    n = sync(rows)
    print(f"{len(rows)} tập trong Excel, tạo mới {n} thư mục, đã cập nhật meta.")


if __name__ == "__main__":
    main()
