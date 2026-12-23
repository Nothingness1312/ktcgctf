import { sb, rpc, configured } from './supabase.js'
import { brandName } from './brand.js'

export const app = $state({
  ready: false,
  pending: 0, // jumlah kerangka halaman yang sedang tampil
  error: '',
  config: null,
  session: null,
  me: null,
  recovery: false,
  now: Date.now(), // waktu server, berdetak tiap detik
  path: location.pathname,
  query: new URLSearchParams(location.search),
  toasts: [],
  ask: null, // pertanyaan konfirmasi yang sedang tampil
})

/* ── Router ── */
export function go(to, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', to)
  const before = app.path
  sync()
  if (app.path !== before) scrollTo(0, 0)
}
function sync() {
  app.path = location.pathname
  app.query = new URLSearchParams(location.search)
}
addEventListener('popstate', sync)
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="/"]')
  if (!a || a.target || a.download || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  go(a.getAttribute('href'))
})

/* ── Toast ── */
let tid = 0
export function toast(text, kind = 'info') {
  const id = ++tid
  app.toasts.push({ id, text, kind })
  setTimeout(() => (app.toasts = app.toasts.filter((t) => t.id !== id)), kind === 'error' ? 7000 : 4500)
}
/** Tanya dulu lewat dialog situs; hasilnya true bila disetujui. Label tombol diambil dari kata pertama. */
export const ask = (text, yes = text.match(/^[A-Z][a-z]+/)?.[0] ?? 'Lanjutkan') =>
  new Promise((resolve) => { app.ask?.resolve(false); app.ask = { text, yes, resolve } })
/** Jalankan aksi; tampilkan error sebagai toast. Mengembalikan true bila berhasil. */
export async function attempt(fn, success) {
  try {
    await fn()
    if (success) toast(success, 'good')
    return true
  } catch (e) {
    toast(e.message, 'error')
    return false
  }
}

/* ── Data global ── */
let offset = 0
export async function loadConfig() {
  const c = await rpc('get_config')
  offset = new Date(c.now).getTime() - Date.now()
  app.now = Date.now() + offset
  app.config = c
  document.title = brandName(c)
}
export async function loadMe() {
  app.me = app.session ? await rpc('me') : null
}
setInterval(() => (app.now = Date.now() + offset), 1000)

export const phase = () => {
  const c = app.config
  if (!c) return 'open'
  if (c.starts_at && app.now < Date.parse(c.starts_at)) return 'before'
  if (c.ends_at && app.now >= Date.parse(c.ends_at)) return 'ended'
  return c.paused ? 'paused' : 'open'
}
export const isAdmin = () => app.me?.role === 'admin'

export async function boot() {
  if (!configured) return
  try {
    const { data } = await sb.auth.getSession()
    app.session = data.session
    await Promise.all([loadConfig(), loadMe()])
  } catch (e) {
    app.error = e.message
  }
  app.ready = true
  sb.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') app.recovery = true
    const changed = session?.user.id !== app.session?.user.id
    app.session = session
    // Jangan memanggil supabase langsung di callback ini (bisa deadlock).
    if (changed) setTimeout(() => loadMe().catch((e) => toast(e.message, 'error')))
  })
  sb.channel('announcements')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'announcements' }, ({ new: a }) => {
      toast(`Pengumuman: ${a.title}`)
      dispatchEvent(new Event('announcement'))
    })
    .subscribe()
  // Ikut menyegarkan data diri, jadi role yang diubah di Supabase dan permintaan teman langsung terasa.
  const refresh = () => document.hidden || Promise.all([loadConfig(), loadMe()]).catch(() => {})
  setInterval(refresh, 60_000)
  document.addEventListener('visibilitychange', refresh)
}

/** Tautan ke pemilik skor: tim di mode tim, orang di mode individu. */
export const accountHref = (r) => (app.config.team_mode ? `/team/${r.id}` : `/u/${r.name}`)
