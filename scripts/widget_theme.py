"""위젯 시즌 디자인 폴더 → 올릴 묶음(iOS·Android). widget-theme.sh 가 부른다.

폴더 하나가 디자인 한 벌이다. 없는 그림·값은 앱에 든 기본 디자인을 쓴다.
theme.json (from·to 만 필수, 그날 포함):
  {"from": "2027-03-20", "to": "2027-04-10",
   "moods": {"*": {"edge": "#E6A0B4", "ink": "#B0506E", "sky": "#FBD9E2"}, "night": {...}},   테두리 · 학습 전 숫자 테두리 · 그 속
   "lit": {"fill": "#FFFFFF", "edge": "#EE8A3C"},                                             학습 뒤 숫자
   "week": {"bg": "#E6FFFDF8", "text": "#5B3A30", "accent": "#F5832F", "empty": "#99B79A86"},  7일 판(#AARRGGBB 가능)
   "small": {"count": {"x":0,"y":0,"s":1}, "hey": {...}},                                     자리 옮기기(위젯 높이 158 기준)·배율(0=숨김)
   "medium": {"count": {...}, "week": {...}, "hey": {...}}}
그림(png·webp·jpg). <장면> = morning noon evening night last done chill sleep shield restart gone record, 또는 모든 장면에 쓰는 all:
  bg_<장면> 3:2 풍경(작은·중간용으로 알아서 자른다) · hey_<장면> 투명 캐릭터 · over_small_<장면> 158:151 · over_medium_<장면> 338:151 투명 장식
  flame · flame_off · shield · gift
  잠금 화면(iPhone, 한 가지 색으로만 보인다 — 흰색 투명 그림): lock_hey · lock_on · lock_today · lock_off
"""
import datetime, hashlib, io, json, os, re, sys
from PIL import Image

MOODS = 'morning noon evening night last done chill sleep shield restart gone record'.split()
PARTS = {'moods', 'lit', 'week', 'small', 'medium', 'from', 'to'}
out, folders = sys.argv[1], sys.argv[2:]
if not folders: sys.exit('디자인 폴더를 적어 주세요')
stop = lambda m: sys.exit('중단: ' + m)
files = {'ios': {}, 'android': {}}


def crop(b, wide, mood):
    """앱에 든 배경과 같은 자리를 자른다"""
    W, H = b.size
    if wide: w, h = W, round(W * 151 / 338); x, y = 0, round((H - h) * .78)
    else: h = round(H / 1.16); w = round(h * 158 / 151); x, y = round((W - w) * (.72 if mood == 'last' else 1)), H - h
    return b.crop((x, y, x + w, y + h))


def save(plat, im, size, fmt, cap):
    im = im.resize(size, Image.LANCZOS)
    if size[0] * size[1] > cap: stop(f'그림이 너무 큽니다 {size}')
    f = io.BytesIO(); im.save(f, fmt, **({'optimize': True} if fmt == 'PNG' else {'quality': 90}))
    b = f.getvalue(); h = hashlib.sha256(b).hexdigest()
    if len(b) > 1_500_000: stop(f'파일이 너무 큽니다 {len(b)}')
    files[plat][h] = b
    return h


def add(imgs, key, im, s3, s2, sa, cap3, cap2, solid=False):
    """기기마다 알맞은 크기로. 상한은 HeyWidgetTheme.swift fits() 와 같다"""
    imgs['ios'][key] = {'3': save('ios', im, s3, 'JPEG' if solid else 'PNG', cap3), '2': save('ios', im, s2, 'JPEG' if solid else 'PNG', cap2)}
    if not key.startswith('lock'): imgs['android'][key] = save('android', im, sa, 'WEBP', 1_000_000)


def high(im, h, cap):
    """높이 h — 넓이가 상한을 넘으면 더 줄인다"""
    k = min(h / im.height, (cap * .98 / (im.width * im.height)) ** .5)
    return max(1, round(im.width * k)), max(1, round(im.height * k))


themes = {'ios': [], 'android': []}
for d in folders:
    t = json.load(open(os.path.join(d, 'theme.json')))
    try: a, b = (datetime.date.fromisoformat(t[k]) for k in ('from', 'to'))
    except (KeyError, ValueError): stop(f'{d}: from·to 는 2027-03-20 처럼')
    if a > b: stop(f'{d}: 끝나는 날이 시작보다 빠릅니다')
    if set(t) - PARTS: stop(f'{d}: 모르는 항목 {set(t) - PARTS}')
    if set(t.get('moods', {})) - set(MOODS) - {'*'}: stop(f'{d}: 모르는 장면 {list(t["moods"])}')
    for g in [*t.get('moods', {}).values(), t.get('lit', {}), t.get('week', {})]:
        for k, v in g.items():
            if not re.fullmatch(r'#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})', v): stop(f'{d}: 색 {k}={v}')
    imgs = {'ios': {}, 'android': {}}
    for f in sorted(os.listdir(d)):
        n, e = os.path.splitext(f)
        if e not in ('.png', '.webp', '.jpg'): continue
        im = Image.open(os.path.join(d, f)); m = n.rsplit('_', 1)[-1]; key = '*' if m == 'all' else m
        scene = m == 'all' or m in MOODS
        if n.startswith('bg_') and scene:
            if abs(im.width / im.height - 1.5) > .02 or im.width < 1000: stop(f'{f}: 가로세로 3:2, 가로 1000 이상')
            im = im.convert('RGB')
            add(imgs, 'bgs_' + key, crop(im, False, m), (474, 453), (300, 287), (631, 603), 300_000, 112_000, True)
            add(imgs, 'bgm_' + key, crop(im, True, m), (780, 348), (600, 268), (1050, 469), 400_000, 240_000, True)
            continue
        im = im.convert('RGBA')
        if n.startswith('hey_') and scene: add(imgs, 'hey_' + key, im, high(im, 384, 300_000), high(im, 260, 112_000), high(im, 440, 400_000), 300_000, 112_000)
        elif n.startswith('over_small_') and scene: add(imgs, 'overs_' + key, im, (474, 453), (300, 287), (631, 603), 300_000, 112_000)
        elif n.startswith('over_medium_') and scene: add(imgs, 'overm_' + key, im, (780, 348), (600, 268), (1050, 469), 400_000, 240_000)
        elif n in ('flame', 'flame_off', 'shield', 'gift'): add(imgs, n, im, high(im, 130, 60_000), high(im, 90, 30_000), high(im, 130, 60_000), 300_000, 112_000)
        elif n == 'lock_hey': add(imgs, n, im, high(im, 200, 60_000), high(im, 160, 30_000), None, 60_000, 30_000)
        elif n in ('lock_on', 'lock_today', 'lock_off'): add(imgs, n, im, high(im, 80, 60_000), high(im, 56, 30_000), None, 60_000, 30_000)
        else: stop(f'{d}: 모르는 그림 이름 {f}')
    for p in themes: themes[p].append({**t, 'id': os.path.basename(os.path.normpath(d)), 'images': imgs[p]})

new = datetime.datetime.now().strftime('w%Y%m%d-%H%M%S')
for p in themes:
    os.makedirs(f'{out}/{p}')
    for h, b in files[p].items(): open(f'{out}/{p}/{h}', 'wb').write(b)
    m = {'id': new, 'build': 999999, 'note': ', '.join(f"{t['id']} {t['from']}~{t['to']}" for t in themes[p]), 'themes': themes[p], 'files': list(files[p])}
    json.dump(m, open(f'{out}/{p}/manifest.json', 'w'), ensure_ascii=False)
    print(f"{p}: 그림 {len(files[p])}개 {sum(map(len, files[p].values())) / 1e6:.2f}MB — {m['note']}")
