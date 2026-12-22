// 웹 v2 → 앱 src/v2 첫 이식(1회용 기록). 파일 구조·코드는 그대로 두고 import.meta.glob 만 정적 표로 바꾼다.
// 이후 화면 파일은 앱에서 직접 고친다. 다시 돌리면 앱 쪽 수정이 사라지므로 새 파일만 복사한다(--force 로 전부).
import fs from 'node:fs'
import path from 'node:path'

const [web, app, list, force] = process.argv.slice(2)
const files = fs.readFileSync(list, 'utf8').trim().split('\n').map((f) => path.relative(web, f))
const SKIP = /^(styles\/|pages\/(DevPreview|HomeMock)|components\/(Tabs|ListRow|Badge|EmptyState)|pages\/study)/
const out = path.join(app, 'src/v2')
const strip = (p) => p.replace(/@2x(?=\.\w+$)/, '')
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const put = (to, buf) => { if (!force && fs.existsSync(to)) return; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, buf) }

// 그림
for (const f of walk(path.join(web, 'assets'))) {
  const r = path.relative(web, f)
  if (/_candidates\/|hey_b_3d\/|fonts\/|\.DS_Store|\.svg$/.test(r)) continue
  put(path.join(out, strip(r)), fs.readFileSync(f))
}
// 소리
for (const f of walk(path.join(web, '../assets/sounds'))) if (/\.(mp3|m4a)$/.test(f)) put(path.join(app, 'src/assets/sounds', path.relative(path.join(web, '../assets/sounds'), f)), fs.readFileSync(f))

const glob = (pat, dir) => {
  const base = path.resolve(web, dir)
  const abs = path.resolve(base, pat)
  const d = abs.split('*')[0].replace(/[^/]*$/, '')
  const re = new RegExp(`^${abs.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\{([^}]+)\}/g, (_, x) => `(${x.replace(/,/g, '|')})`).replace(/\*\*\//g, '§').replace(/\*/g, '[^/]*').replace(/§/g, '(.*/)?')}$`)
  if (!fs.existsSync(d)) return []
  return walk(d).filter((f) => re.test(f) && !/_candidates\/|hey_b_3d\//.test(f)).map((f) => { let r = path.relative(base, f); if (!r.startsWith('.')) r = `./${r}`; return r })
}
for (const f of files) {
  if (SKIP.test(f)) continue
  let s = fs.readFileSync(path.join(web, f), 'utf8')
  s = s.replace(/import\.meta\.glob\(\s*'([^']+)'[^)]*\)/g, (_, pat) => `{\n${glob(pat, path.dirname(f)).map((r) => `  '${r}': require('${strip(r)}'),`).join('\n')}\n}`)
  s = s.replace(/(from|import) '([^']+)@2x(\.\w+)'/g, "$1 '$2$3'").replace(/\?url'/g, "'")
  put(path.join(out, f), s)
}
