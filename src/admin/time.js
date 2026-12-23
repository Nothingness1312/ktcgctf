// <input type="datetime-local"> memakai waktu lokal browser; database menyimpan UTC.
export function toLocal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
export const fromLocal = (s) => (s ? new Date(s).toISOString() : null)
