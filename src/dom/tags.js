// babel-dom 이 소문자 JSX 태그를 이 표로 바꾼다: <div> → <_Dom.div>
import { el } from './box'
import { SVG_TAGS } from './svg'

const TAGS = ['div', 'span', 'p', 'button', 'img', 'svg', 'h1', 'h2', 'h3', 'b', 'strong', 'em', 'i', 'a', 'br', 'label', 'input', 'form', 'section', 'ul', 'li', 'small', 'u', 'mark', ...SVG_TAGS]
const T = {}
TAGS.forEach((t) => { T[t] = el(t) })
module.exports = T
