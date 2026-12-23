"""Dò thợ lơ lửng / bị chôn và máy quay chui xuống đất ở đầu, giữa, cuối mọi cảnh.

    python3 tools/stand_check.py XTN06 XTN28 --jobs 4
"""
import argparse, json
from concurrent.futures import ThreadPoolExecutor
from shot_audit import render, timed_path


def check(code):
    r = render("--json", timed_path(code), "--stand", "--w", 320, "--h", 180)
    if r.returncode:
        return code, None, [(r.stderr.strip().splitlines() or ["?"])[-1]]
    shots, bad = json.loads(r.stdout.strip().splitlines()[-1]), []
    for s in shots:
        a, why = s["at"], []
        fl, bu = max(a, key=lambda x: x["float"]), max(x["buried"] for x in a)
        if fl["float"] >= 2:
            why.append(f"LƠ LỬNG {fl['float']}/{min(fl['n'], 12)} người, cách mặt đất {fl['gap']} m")
        if bu >= 2:
            why.append(f"BỊ CHÔN {bu} người")
        if any(x["under"] for x in a):
            why.append("MÁY QUAY DƯỚI ĐẤT " + "".join("x" if x["under"] else "." for x in a))
        if why:
            bad.append(f"{s['id']:<16} " + "; ".join(why))
    return code, len(shots), bad


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("codes", nargs="+")
    ap.add_argument("--jobs", type=int, default=4)
    a = ap.parse_args()
    with ThreadPoolExecutor(a.jobs) as ex:
        for code, n, bad in ex.map(check, a.codes):
            print(f"{code}  {len(bad)}/{n} cảnh", flush=True)
            for b in bad:
                print("   ", b, flush=True)
