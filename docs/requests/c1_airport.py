#!/usr/bin/env python3
"""Gán tay góc máy cho XTN41, XTN49 (builder airport, đợt 2): mỗi cảnh một danh sách (góc, từ, đến[, startDeg])."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from c1_cameras import LIFE_VIEWS  # noqa: E402

M41 = {'hook': [('aerial', 1, 1), ('landside', 1, 1), ('gate', 1, 1)], 'why': [('profile', 1, 1), ('hero', 1, 1)], 'scale': [('top', 1, 1), ('wide', 1, 1)],
  'phases': [('aerial', .5, .5, 60), ('roofClose', 1, 1)], 'people': [('life', .02, .06), ('earth', .03, .08)], 'resettle': [('lifeCar', .05, .1), ('wide', .05, .05, 300)],
  'site': [('earth', .06, .12, 200), ('lifeTop', .08, .12), ('lifeCar', .1, .12)], 'site2': [('aerial', .1, .12, 120), ('top', .12, .12)],
  'runway': [('runwayCut', .3, .3), ('lifeTop', .2, .35)], 'runway2': [('runwayLow', .3, .4), ('frontier', .25, .38), ('earth', .4, .4, 60)],
  'runway3': [('gate', .95, .95), ('airside', 1, 1), ('hero', 1, 1, 200)], 'tower': [('towerClose', .6, .9), ('towerClose', 1, 1, 40)],
  'connect': [('landside', 1, 1, 220), ('aerial', 1, 1, 0)], 'money': [('wide', 1, 1, 200), ('profile', 1, 1, 90)], 'money2': [('top', 1, 1, 120), ('landside', 1, 1, 300)],
  'workers': [('life', .5, .5), ('lifeTop', .5, .6)], 'terminal': [('frontier', .45, .6), ('roofClose', .7, .7), ('landside', .6, .6)],
  'structure': [('cutZ', .55, .55), ('lifeTop2', .55, .6), ('hero', .6, .6, 120)], 'roof': [('roofClose', .7, .85, 120), ('frontier', .7, .85), ('underRoof', .85, .85)],
  'roof2': [('hero', .8, .8, 260), ('top', .85, .85, 300)], 'cut': [('cut', 1, 1), ('cutZ', 1, 1)], 'ops': [('airside', 1, 1, 200), ('pier', 1, 1)],
  'revenue': [('gate', 1, 1, 120), ('wide', 1, 1, 40)], 'progress': [('aerial', .92, .92, 160), ('hero', .92, .92, 300)],
  'delay': [('towerClose', 1, 1, 140), ('low', 1, 1), ('profile', 1, 1, 300)], 'outro': [('hero', 1, 1, 330), ('wide', 1, 1, 110)]}
M49 = {'hook': [('landside', 1, 1), ('underRoof', 1, 1), ('aerial', 1, 1)], 'plan': [('profile', 1, 1), ('wide', 1, 1)], 'site': [('earth', .05, .12), ('life', .04, .1)],
  'runway': [('runwayLow', .25, .4), ('frontier', .2, .38), ('runwayCut', .3, .3)], 'terminal': [('frontier', .45, .6), ('lifeTop', .5, .6), ('landside', .65, .65, 220)],
  'structure': [('cutZ', .5, .55), ('lifeTop2', .55, .6)], 'roof': [('roofClose', .7, .85), ('frontier', .72, .85)], 'smoke': [('underRoof', .9, .9), ('cut', 1, 1)],
  'design': [('hero', 1, 1, 120), ('top', 1, 1)], 'cancel': [('gate', 1, 1), ('landside', 1, 1, 300)], 'cut': [('cutZ', 1, 1), ('cut', .9, .9)],
  'cables': [('roofClose', 1, 1, 200), ('lifeCar', .9, .9)], 'defects': [('life', .9, .9), ('pier', 1, 1)], 'people': [('lifeTop', .9, .9), ('airside', 1, 1)],
  'money': [('wide', 1, 1, 200), ('profile', 1, 1, 90)], 'money-base': [('aerial', 1, 1, 60), ('hero', 1, 1, 260)], 'money-forecast': [('top', 1, 1, 200), ('landside', 1, 1, 60)],
  'money-flaws': [('underRoof', .95, .95), ('roofClose', 1, 1, 60), ('towerClose', 1, 1)], 'money-who': [('aerial', 1, 1, 300), ('gate', 1, 1, 120), ('wide', 1, 1, 320)],
  'money-debt': [('profile', 1, 1, 300), ('hero', 1, 1, 30), ('towerClose', 1, 1, 120)], 'opening': [('runwayLow', 1, 1), ('airside', 1, 1, 200), ('pier', 1, 1)],
  'after': [('aerial', 1, 1, 150), ('low', 1, 1)], 'lesson1': [('roofClose', 1, 1, 300), ('cut', 1, 1)], 'lesson2': [('earth', 1, 1, 100), ('hero', 1, 1, 200)],
  'outro': [('hero', 1, 1, 330), ('wide', 1, 1, 110)]}
CFG = {'XTN41': (M41, [170, 0, -70]), 'XTN49': (M49, [120, 0, -60])}

def main():
  for code in sys.argv[1:]:
      M, pos = CFG[code]
      f = ROOT / 'episodes' / code / 'episode.json'
      e = json.loads(f.read_text(encoding='utf-8'))
      ids = {p['id'] for p in e['props']}
      if 'life' not in ids:
          e['props'] += [{"id": "life", "type": "site_life", "pos": pos, "workers": 16, "spread": 14, "stacks": 3,
                          "vehicles": [{"kind": "excavator", "from": [-6, -10], "to": [-6, -10]}, {"kind": "mixer", "from": [-20, 14], "to": [24, 14], "speed": 3},
                                       {"kind": "dump", "from": [22, -14], "to": [-22, -14], "speed": 4}]},
                         {"id": "lifeTop", "type": "site_life", "follow": "frontier", "workers": 10, "spread": 7, "stacks": 1}]
      e.setdefault('views', {}).update(LIFE_VIEWS)
      for s in e['shots']:
          for p, m in zip(s['parts'], M[s['id']]):
              p['camera'] = {'view': m[0], **({'startDeg': m[3]} if len(m) > 3 else {})}
              p['progress'] = [m[1], m[2]]
              v = m[0]
              p['hide'] = ['lifeTop'] if v in ('life', 'lifeCar') else ['life'] if v.startswith('lifeTop') else ['life', 'lifeTop']
      f.write_text(json.dumps(e, ensure_ascii=False, indent=2), encoding='utf-8')
      print(code, 'ok')


if __name__ == "__main__":
    main()
