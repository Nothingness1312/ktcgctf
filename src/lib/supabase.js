import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_KEY
export const configured = Boolean(url && key)
export const sb = configured ? createClient(url, key) : null

const FRIENDLY = [
  [/Invalid login credentials/i, 'Email atau password salah.'],
  [/Email not confirmed/i, 'Email belum dikonfirmasi. Cek kotak masukmu.'],
  [/already registered/i, 'Email ini sudah terdaftar.'],
  [/Database error saving new user/i, 'Pendaftaran ditolak: username sudah dipakai atau pendaftaran ditutup.'],
  [/rate limit/i, 'Terlalu banyak percobaan. Coba lagi sebentar lagi.'],
  [/should be different from the old/i, 'Password baru harus berbeda dari yang lama.'],
  [/Password should/i, 'Password terlalu lemah atau terlalu pendek.'],
  [/Failed to fetch|NetworkError|Load failed/i, 'Tidak bisa terhubung ke server. Cek koneksimu.'],
  [/duplicate key/i, 'Nama itu sudah dipakai.'],
  [/violates check constraint/i, 'Ada isian yang nilainya di luar batas.'],
]
export const errText = (e) => {
  const m = e?.message ?? String(e)
  return FRIENDLY.find(([re]) => re.test(m))?.[1] ?? m
}

/** Lempar error yang sudah ramah dibaca, kembalikan data. */
export async function q(promise) {
  const { data, error } = await promise
  if (error) throw new Error(errText(error))
  return data
}
export const rpc = (fn, args) => q(sb.rpc(fn, args))
