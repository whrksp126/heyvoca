// src/v2 의 웹 JSX 를 네이티브로 — 소문자 태그를 src/dom 컴포넌트로, 웹 라이브러리 import 를 대응 모듈로 바꾼다.
// 덕분에 화면 파일은 웹(heyvoca_front/src/v2)과 거의 같은 모습으로 남아 비교·동기화가 쉽다.
const SRC = { 'framer-motion': '@hvdom/motion', 'react-dom': '@hvdom/portal', 'react-router-dom': '@hvdom/router', '@phosphor-icons/react': '@hvdom/icons' }
const GLOBALS = new Set(['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'URLSearchParams', 'Event', 'PopStateEvent', 'setTimeout', 'setInterval'])
module.exports = ({ types: t }) => ({
  name: 'hv-dom',
  visitor: {
    Program: {
      enter(path, state) {
        const f = state.filename || ''
        state.on = /[\\/]src[\\/](v2|webutils)[\\/]/.test(f)
        if (!state.on) return
        let used = false
        const globals = new Set()
        if (/\.jsx$/.test(f) && !path.scope.hasBinding('React')) path.unshiftContainer('body', t.importDeclaration([t.importDefaultSpecifier(t.identifier('React'))], t.stringLiteral('react')))
        path.traverse({
          JSXIdentifier(p) {
            const inTag = (p.parentPath.isJSXOpeningElement() || p.parentPath.isJSXClosingElement()) && p.key === 'name'
            if (!inTag || !/^[a-z]/.test(p.node.name)) return
            used = true
            p.replaceWith(t.jsxMemberExpression(t.jsxIdentifier('_Dom'), t.jsxIdentifier(p.node.name)))
            p.skip()
          },
          ImportDeclaration(p) {
            const s = p.node.source.value
            if (/\.css$/.test(s)) { p.remove(); return }
            if (SRC[s]) p.node.source = t.stringLiteral(SRC[s])
          },
          MemberExpression(p) { // import.meta.env.DEV 등
            if (p.node.object.type === 'MetaProperty') p.replaceWith(t.objectExpression([t.objectProperty(t.identifier('VITE_V2_MOCK'), t.stringLiteral(process.env.HV_MOCK || ''))]))
          },
        })
        path.scope.crawl()
        for (const g of Object.keys(path.scope.globals)) if (GLOBALS.has(g)) globals.add(g)
        if (globals.size) path.unshiftContainer('body', t.importDeclaration([...globals].map((g) => t.importSpecifier(t.identifier(g), t.identifier(g))), t.stringLiteral('@hvdom/web')))
        if (used) path.unshiftContainer('body', t.importDeclaration([t.importNamespaceSpecifier(t.identifier('_Dom'))], t.stringLiteral('@hvdom/tags')))
      },
    },
  },
})
