# KTCG CTF

Platform CTF khusus web exploitation yang ringan: SPA statis (Svelte 5 + Vite) dengan Supabase sebagai seluruh backend.
Tidak ada server aplikasi. Pengecekan flag, skor, freeze, dan hak akses semuanya berjalan di Postgres.

## Pasang

1. **Buat project** di [supabase.com](https://supabase.com).
2. **Jalankan skema.** Tempel isi tiap file di `supabase/migrations/` ke SQL Editor lalu Run, berurutan sesuai nama,
   atau lewat CLI: `npx supabase login && npx supabase link && npx supabase db push`.
   `supabase/seed.sql` (soal contoh) tidak ikut di repo karena berisi flag.
3. **Isi `.env`**: `cp .env.example .env`, lalu isi URL project dan *publishable key*.
   Jangan pernah memakai secret/service_role key di sini.
4. **Jalankan**: `npm install && npm run dev`, buka http://localhost:5173 dan daftar akun.
5. **Jadikan dirimu admin** di SQL Editor, lalu muat ulang halaman:

   ```sql
   update public.profiles set role = 'admin' where username = 'usernamemu';
   ```

   Bisa juga lewat Table Editor → `profiles` → kolom `role` (pilihan `player` / `admin`).

### Email: wajib dicek sebelum acara

Pengirim email bawaan Supabase hanya untuk uji coba dan sangat dibatasi. Di **Authentication**, pilih salah satu:

- pasang SMTP sendiri (Resend, Brevo, dll.), atau
- matikan *Confirm email* supaya peserta langsung masuk (reset password tetap butuh SMTP).

Isi juga **URL Configuration**: Site URL = domainmu, Redirect URLs = `https://domainmu/**` dan `http://localhost:5173/**`.

### Keamanan di dashboard Supabase

Yang tidak bisa diatur lewat SQL: nyalakan *Confirm email* (dengan SMTP sendiri), panjang password minimal 8,
dan CAPTCHA bila ada pendaftaran bot. Header CSP di `vercel.json` dan `public/_headers` mengizinkan
`*.supabase.co`; tambahkan domainmu bila memakai custom domain Supabase.

### Reset password

Hanya admin yang bisa me-reset, lewat Admin → Peserta → Reset password. Peserta diarahkan membuka tiket Discord.
Untuk admin yang lupa password: ubah sementara `role`-nya jadi `player` di Table Editor, lalu minta admin lain me-reset.

### Ganti password

Form di halaman Akun selalu meminta password lama. Supaya server juga menolaknya bila form dilewati,
nyalakan opsi *require current password* di pengaturan Authentication (di lokal sudah aktif lewat `config.jsonc`).

## Deploy

Hubungkan repo ke Vercel, Netlify, atau Cloudflare Pages. Build `npm run build`, output `dist`,
dan isi `VITE_SUPABASE_URL` serta `VITE_SUPABASE_KEY` (dan `VITE_DISCORD_URL` untuk tombol Discord) di environment variables.

## Scoring

| Jenis | Nilai |
|---|---|
| Statis | tetap |
| Dinamis, parabola | `ceil((min − awal) / decay² × (solve − 1)² + awal)`, tidak pernah di bawah minimum |
| Dinamis, linear | `awal − decay × (solve − 1)`, tidak pernah di bawah minimum |

Nilai dinamis berlaku surut: saat soal makin banyak diselesaikan, poin semua penyelesainya ikut turun.
Seri dimenangkan oleh yang solve terakhirnya lebih dulu. Admin, akun terblokir, dan akun tersembunyi tidak dihitung.

## Perilaku yang perlu diketahui

- **Freeze** juga membekukan nilai dan jumlah solve di halaman soal. Kosongkan waktu freeze untuk membuka hasil akhir.
- **Mode tim** hanya bisa diganti saat belum ada progres. Uji coba dulu? Pakai *Reset progres* di Pengaturan.
- **Anggota tim terkunci** setelah tim mengirim flag atau membuka hint pertama; hanya admin yang bisa mengeluarkan anggota.
- **Pendaftaran ditutup** juga memblokir pembuatan user dari dashboard Supabase.
- **Ekspor JSON** soal berisi flag. File lampiran tidak ikut.
- **Foto profil** dimuat langsung dari tautan milik peserta, jadi pemilik server gambar bisa melihat IP orang yang membuka profilnya.
- **Halaman dalam** (dashboard, soal, scoreboard, profil, teman) wajib login; scoreboard juga ditolak di sisi server.
- **Flag admin** hanya dites, tidak dicatat.

## Tes

Butuh Docker. Tes ini mereset progres, jadi hanya mau berjalan di Supabase lokal.

```sh
npx supabase start
npm run test:db
```

## Struktur

```
supabase/migrations/   tabel, RLS, RPC (semua logika & keamanan)
src/lib/               klien Supabase, state + router, format
src/pages/             halaman peserta
src/admin/             panel admin (dimuat hanya untuk admin)
src/ui/                label celah, avatar, ikon, grafik skor
```
