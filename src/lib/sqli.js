// Simulator kecil untuk soal percobaan di halaman depan. Semuanya di browser; tidak ada database.
// Hanya memahami satu klausa WHERE: string, angka, kolom, = != <> < > LIKE, AND/OR/NOT, kurung, dan komentar.
const USERS = [{ id: 1, username: 'admin', password: 'x9!vQ2_tidak_akan_ketebak' }, { id: 2, username: 'kasir', password: 'Lm3#pp_ini_juga' }]
export const PARTS = ["SELECT * FROM users WHERE username = '", "' AND password = '", "'"]

function tokenize(s) {
  const out = []
  for (let i = 0; i < s.length; ) {
    const r = s.slice(i)
    let m
    if ((m = /^\s+/.exec(r))) i += m[0].length
    else if (/^(--|#|;)/.test(r)) break
    else if (r.startsWith('/*')) { const e = r.indexOf('*/'); if (e < 0) break; i += e + 2 }
    else if (r[0] === "'" || r[0] === '"') {
      let v = '', j = 1
      for (; ; j++) {
        if (j >= r.length) throw new Error('tanda kutip tidak ditutup')
        if (r[j] === r[0]) { if (r[j + 1] === r[0]) j++; else break }
        v += r[j]
      }
      out.push({ t: 'val', v, raw: r.slice(0, j + 1) }); i += j + 1
    } else if ((m = /^\d+(\.\d+)?/.exec(r))) { out.push({ t: 'val', v: Number(m[0]), raw: m[0] }); i += m[0].length }
    else if ((m = /^(\|\||&&|!=|<>|<=|>=|[=<>()!])/.exec(r))) { const x = { '||': 'OR', '&&': 'AND', '!': 'NOT', '<>': '!=' }[m[0]] ?? m[0]; out.push({ t: x, raw: m[0] }); i += m[0].length }
    else if ((m = /^[a-z_]\w*/i.exec(r))) {
      const w = m[0].toUpperCase()
      if (w === 'UNION') throw new Error('UNION tidak didukung di latihan ini. Ada cara yang lebih pendek')
      out.push(['AND', 'OR', 'NOT', 'LIKE'].includes(w) ? { t: w, raw: m[0] } : w === 'TRUE' || w === 'FALSE' ? { t: 'val', v: +(w === 'TRUE'), raw: m[0] } : { t: 'col', v: m[0].toLowerCase(), raw: m[0] })
      i += m[0].length
    } else throw new Error(`karakter tak terduga "${r[0]}"`)
  }
  return out
}
function compile(tokens) {
  let i = 0
  const near = () => { throw new Error(tokens[i] ? `sintaks salah di dekat ${tokens[i].raw}` : 'query berakhir terlalu cepat') }
  const chain = (sub, op, f) => () => { let l = sub(); while (tokens[i]?.t === op) { i++; const a = l, b = sub(); l = (u) => f(a(u), b(u)) } return l }
  const operand = () => {
    const k = tokens[i]
    if (k?.t === '(') { i++; const e = or(); if (tokens[i]?.t !== ')') near(); i++; return e }
    if (k?.t === 'val') { i++; return () => k.v }
    if (k?.t === 'col') { if (!(k.v in USERS[0])) throw new Error(`kolom "${k.v}" tidak ada`); i++; return (u) => u[k.v] }
    near()
  }
  const n = (v) => (typeof v === 'number' ? v : typeof v === 'boolean' ? +v : parseFloat(v) || 0)
  const pair = (a, b) => (typeof a === 'string' && typeof b === 'string' ? [a.toLowerCase(), b.toLowerCase()] : [n(a), n(b)])
  const OPS = {
    '=': (a, b) => a === b, '!=': (a, b) => a !== b, '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b,
    LIKE: (a, b) => { const p = String(b).split('%'); let s = String(a); if (p.length === 1) return s === p[0]; if (!s.startsWith(p[0]) || !s.endsWith(p.at(-1))) return false; let at = p[0].length; for (const x of p.slice(1, -1)) { at = s.indexOf(x, at); if (at < 0) return false; at += x.length } return at <= s.length - p.at(-1).length },
  }
  const cmp = () => {
    if (tokens[i]?.t === 'NOT') { i++; const e = cmp(); return (u) => !n(e(u)) }
    const a = operand(), op = OPS[tokens[i]?.t]
    if (!op) return a
    i++
    const b = operand()
    return (u) => op(...pair(a(u), b(u)))
  }
  const and = chain(cmp, 'AND', (a, b) => !!n(a) && !!n(b))
  const or = chain(and, 'OR', (a, b) => !!n(a) || !!n(b))
  const e = or()
  if (i < tokens.length) near()
  return (u) => !!n(e(u))
}
/** → { user } | { user: null } | { error } */
export function login(username, password) {
  const where = (PARTS[0] + username + PARTS[1] + password + PARTS[2]).split('WHERE ').slice(1).join('WHERE ')
  try { return { user: USERS.find(compile(tokenize(where)))?.username ?? null } } catch (e) { return { error: e.message } }
}
