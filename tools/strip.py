"""Tờ hình đầu, giữa, cuối của từng cảnh để soi bằng mắt trước khi render.

    python3 tools/strip.py XTN38                      # mọi cảnh, ra build/XTN38/strip/01.png, 02.png…
    python3 tools/strip.py XTN38 cut~1 found~2        # chỉ các cảnh nêu tên
Mỗi hàng một đoạn (tên in ở góc), ba cột là 5%, 50% và 95% thời lượng; mỗi tờ 8 hàng.
"""
import json, os, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AT, ROWS = ('0.05', '0.5', '0.95'), 8


def main():
    ep, want = sys.argv[1], sys.argv[2:]
    shots = json.load(open(f'{ROOT}/episodes/{ep}/episode.json'))['shots']
    ids = want or [f"{s['id']}~{i + 1}" for s in shots if 'parts' in s for i in range(len(s['parts']))]  # cảnh không có parts không lên phim
    out = f'{ROOT}/build/{ep}/strip'
    shutil.rmtree(out, ignore_errors=True); os.makedirs(f'{out}/f')

    def still(job):
        i, a = job
        r = subprocess.run([sys.executable, f'{ROOT}/tools/shot_audit.py', ep, '--still', i, '--at', a, '--out', f'{out}/f/{i}_{a}.png'], capture_output=True, text=True)
        if not os.path.exists(f'{out}/f/{i}_{a}.png'):
            print(f'LỖI {i} @{a}: {(r.stderr or r.stdout).strip()[-200:]}')
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(still, [(i, a) for i in ids for a in AT]))
    for n in range(0, len(ids), ROWS):
        rows = ids[n:n + ROWS]
        sheet = Image.new('RGB', (1440, 270 * len(rows)))
        for j, i in enumerate(rows):
            for k, a in enumerate(AT):
                f = f'{out}/f/{i}_{a}.png'
                if os.path.exists(f):
                    sheet.paste(Image.open(f).convert('RGB').resize((480, 270)), (480 * k, 270 * j))
            ImageDraw.Draw(sheet).text((6, 270 * j + 4), i, fill='red')
        p = f'{out}/{n // ROWS + 1:02d}.png'; sheet.save(p); print(p)


main()
