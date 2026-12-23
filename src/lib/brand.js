// Nama diambil dari Admin → Pengaturan. Nama bawaan lama di database dianggap "belum diatur".
export const brandName = (c) => (!c?.name || c.name === 'SiteCTF' ? 'KTCG CTF' : c.name)
export const tagline = (c) => (!c?.tagline || c.tagline === 'Kibarkan benderamu.' ? 'Semua soalnya web exploitation.' : c.tagline)

// Tautan undangan server Discord tempat peserta membuka tiket laporan (opsional, dari .env).
const invite = (import.meta.env.VITE_DISCORD_URL ?? '').trim()
export const DISCORD = /^https:\/\//i.test(invite) ? invite : ''
export const reportTemplate = (c, username) => `**Soal:** ${c.title}
**Username:** ${username}
**Target / URL:** ${/^https?:/.test(c.connection_info ?? '') ? c.connection_info : ''}
**Jenis kerentanan:** 
**Langkah mengulangi:**
1. 
**Dampak:** 
**Bukti (request, screenshot, atau video):** 
`

// [nama, kode, warna, contoh, penjelasan]
export const CLASSES = [
  ['Recon', 'RECON', '#d9d9e3', '/.git/HEAD', 'File dan komentar yang lupa dihapus sebelum rilis.'],
  ['SQL Injection', 'SQL', '#62e6ff', "' OR 1=1-- -", 'Input yang ikut dijalankan sebagai query.'],
  ['XSS', 'XSS', '#ffb02e', '<svg onload=alert(1)>', 'Skrip milikmu berjalan di browser orang lain.'],
  ['Access Control', 'IDOR', '#c9ff2f', 'GET /invoice/1002', 'Data orang lain terbuka hanya dengan mengganti ID.'],
  ['Authentication', 'AUTH', '#ff9de6', '{"alg":"none"}', 'Login, session, dan JWT yang bisa dipalsukan.'],
  ['SSRF', 'SSRF', '#ff7a59', 'url=http://169.254.169.254/', 'Server disuruh mengakses jaringan dalamnya sendiri.'],
  ['Path Traversal', 'LFI', '#b9a5ff', '../../../../etc/passwd', 'Keluar dari folder yang seharusnya.'],
  ['File Upload', 'FILE', '#5ff0b0', 'avatar.php.jpg', 'Foto profil yang ternyata bisa dieksekusi.'],
  ['Command Injection', 'CMD', '#ff6b8b', '127.0.0.1; id', 'Satu titik koma, lalu shell.'],
  ['SSTI', 'SSTI', '#ffe14d', '{{7*7}}', 'Template yang mengevaluasi input pengguna.'],
  ['Business Logic', 'LOGIC', '#8ec5ff', 'qty=-1', 'Kodenya benar, alurnya yang salah.'],
]
const ALIAS = { sqli: 'sql injection', idor: 'access control', auth: 'authentication', jwt: 'authentication', lfi: 'path traversal', upload: 'file upload', 'cross-site scripting': 'xss', rce: 'command injection' }
export const cat = (name) => {
  const k = (name ?? '').trim().toLowerCase()
  const f = CLASSES.find(([n]) => n.toLowerCase() === (ALIAS[k] ?? k))
  return f ? { code: f[1], color: f[2] } : { code: (name ?? '?').replace(/[^a-z0-9]/gi, '').slice(0, 4).toUpperCase() || '?', color: '#d9d9e3' }
}
export const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'soal'

/** Gelar menurut persentase soal yang selesai. */
const LEVELS = [[0, 'Pendatang'], [1, 'Pemula'], [15, 'Penjelajah'], [35, 'Peretas'], [60, 'Ahli'], [85, 'Elit'], [100, 'Legenda']]
export function level(done, total) {
  const pct = total ? (done / total) * 100 : 0
  const i = LEVELS.findLastIndex(([m]) => pct >= m)
  const next = LEVELS[i + 1]
  return { title: LEVELS[i][1], pct, next: next && total ? { title: next[1], need: Math.max(1, Math.ceil((next[0] / 100) * total) - done) } : null }
}
