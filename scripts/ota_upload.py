"""백엔드 컨테이너 안에서 실행 — tar(표준 입력)의 묶음을 objectstore ota/ 에 올린다. 키는 컨테이너 환경변수를 그대로 쓴다."""
import io, json, os, sys, tarfile
sys.path.insert(0, '/app')
from app.services.tts.storage import TTSStorage

st = TTSStorage(role='rw')
channel, platform, version, action = sys.argv[1:5]
live = f'ota/{channel}/{platform}/{version}.json'
hist = f'ota/{channel}/{platform}/{version}/'
put = lambda k, b, t: st._client.put_object(st.bucket, k, io.BytesIO(b), len(b), content_type=t)

if action == 'list':
    now = (st.get_json(live) or {}).get('id')
    for o in sorted(st._client.list_objects(st.bucket, prefix=hist), key=lambda o: o.object_name):
        i = os.path.basename(o.object_name)[:-5]
        print(('* ' if i == now else '  ') + i, (st.get_json(o.object_name) or {}).get('note', ''))
elif action == 'use':   # 예전 묶음으로 되돌리기(builtin = 앱에 든 화면)
    i = sys.argv[5]
    m = {'id': 'builtin'} if i == 'builtin' else st.get_json(f'{hist}{i}.json')
    if not m: sys.exit('그런 묶음이 없습니다: ' + i)
    put(live, json.dumps(m, ensure_ascii=False).encode(), 'application/json'); print('지금 내보내는 묶음:', i)
else:
    t = tarfile.open(fileobj=sys.stdin.buffer, mode='r|')
    have = {o.object_name for o in st._client.list_objects(st.bucket, prefix='ota/files/', recursive=True)}
    m, n, size = None, 0, 0
    for f in t:
        b = t.extractfile(f).read()
        if f.name == 'manifest.json': m = json.loads(b); continue
        k = 'ota/files/' + f.name
        if k in have: continue
        put(k, b, 'application/octet-stream'); n += 1; size += len(b)
    raw = json.dumps(m, ensure_ascii=False).encode()
    put(f"{hist}{m['id']}.json", raw, 'application/json'); put(live, raw, 'application/json')
    print(f"{platform} {version} {m['id']} 올림 — 새 파일 {n}개 {size / 1e6:.1f}MB / 전체 {len(m['files'])}개")
