import { marked } from 'marked'
import DOMPurify from 'dompurify'

DOMPurify.addHook('afterSanitizeAttributes', (n) => {
  if (n.tagName === 'A' && /^https?:/i.test(n.getAttribute('href') ?? '')) {
    n.setAttribute('target', '_blank')
    n.setAttribute('rel', 'noopener noreferrer')
  }
})
export const md = (s) => DOMPurify.sanitize(marked.parse(s ?? '', { breaks: true, gfm: true }))

const n = new Intl.NumberFormat('id-ID')
const dt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const full = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' })
export const num = (x) => n.format(x)
export const when = (x) => (x ? dt.format(new Date(x)) : '–')
export const whenFull = (x) => (x ? full.format(new Date(x)) : '–')
export const size = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB')
export const DIFF = { easy: 'Mudah', medium: 'Sedang', hard: 'Sulit', insane: 'Gila' }

export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const p = (x) => String(x).padStart(2, '0')
  const d = Math.floor(s / 86400)
  return `${d ? d + ' hari ' : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`
}

/** Cermin dari private.calc_value di SQL; hanya untuk pratinjau di panel admin. */
export function calcValue(c, solves) {
  const k = Math.max(solves - 1, 0)
  if (c.scoring === 'static') return c.initial
  if (c.decay_fn === 'linear') return Math.max(c.minimum, c.initial - c.decay * k)
  return Math.max(c.minimum, Math.ceil(((c.minimum - c.initial) / c.decay ** 2) * k * k + c.initial))
}
export function download(name, text, type) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
