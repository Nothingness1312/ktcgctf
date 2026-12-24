<script>
  import { app, ask, attempt, loadConfig, toast } from '../lib/state.svelte.js'
  import { q, rpc, sb } from '../lib/supabase.js'
  import { toLocal, fromLocal } from './time.js'
  const { now, frozen, accounts, challenges, ...cfg } = $state.snapshot(app.config)
  let s = $state({ ...cfg, starts_at: toLocal(cfg.starts_at), ends_at: toLocal(cfg.ends_at), freeze_at: toLocal(cfg.freeze_at) })
  const timed = Boolean(cfg.starts_at || cfg.ends_at || cfg.freeze_at)
  let busy = $state(false), word = $state('')
  async function save(e) {
    e.preventDefault()
    busy = true
    await attempt(async () => {
      const v = { ...$state.snapshot(s), starts_at: fromLocal(s.starts_at), ends_at: fromLocal(s.ends_at), freeze_at: fromLocal(s.freeze_at) }
      if (v.starts_at && v.ends_at && v.ends_at <= v.starts_at) throw new Error('Waktu selesai harus setelah waktu mulai.')
      await q(sb.from('settings').update(v).eq('id', 1)); await loadConfig()
    }, 'Pengaturan tersimpan.')
    busy = false
  }
  const reset = (e) => { e.preventDefault(); attempt(async () => { await rpc('admin_reset_progress'); word = '' }, 'Progres direset.') }

  // null = belum diketahui, 'missing' = SQL-nya belum dijalankan.
  let hook = $state(null), hookUrl = $state(''), sending = $state(false)
  rpc('admin_webhook_active').then((v) => (hook = v), () => (hook = 'missing'))
  const saveHook = (e) => { e.preventDefault(); attempt(async () => { await rpc('admin_set_webhook', { p_url: hookUrl, p_site: location.origin }); hook = true; hookUrl = '' }, 'Webhook tersimpan.') }
  const dropHook = async () => (await ask('Putuskan webhook? Discord tidak akan dikabari lagi.', 'Putuskan')) && attempt(async () => { await rpc('admin_set_webhook', { p_url: '', p_site: '' }); hook = false }, 'Webhook diputus.')
  async function testHook() {
    sending = true
    await attempt(async () => {
      const id = await rpc('admin_test_webhook')
      let code = null
      for (let i = 0; i < 8 && code === null; i++) { await new Promise((r) => setTimeout(r, 1000)); code = await rpc('admin_webhook_result', { p_id: id }) }
      if (code === null) throw new Error('Belum ada jawaban dari Discord. Cek channel-nya.')
      if (code < 200 || code > 299) throw new Error(code ? `Discord menolak pesan (kode ${code}). Cek apakah webhook masih ada.` : 'Tidak bisa terhubung ke Discord.')
      toast('Pesan tes terkirim.', 'good')
    })
    sending = false
  }
</script>

<h1>Pengaturan</h1>
<form class="stack" onsubmit={save}>
  <section class="panel stack"><h2>Identitas</h2>
    <div class="grid2"><label class="field">Nama situs <input bind:value={s.name} required maxlength="60" /></label><label class="field">Slogan <input bind:value={s.tagline} maxlength="200" /></label><label class="field">Contoh format flag <input class="mono" bind:value={s.flag_format} /></label></div>
    <label class="field">Isi beranda (Markdown) <textarea bind:value={s.home_md}></textarea></label><label class="field">Aturan (Markdown) <textarea bind:value={s.rules_md}></textarea></label></section>
  <section class="panel stack"><h2>Akses soal</h2>
    <label class="check"><input type="checkbox" bind:checked={s.paused} /> Jeda sementara (flag dan hint tidak bisa dipakai)</label>
    <details open={timed}><summary>Batasi waktu (opsional)</summary><div class="stack" style="margin-top: 1rem"><p class="help">Biarkan kosong supaya soal terbuka terus. Memakai zona waktu perangkatmu ({Intl.DateTimeFormat().resolvedOptions().timeZone}).</p>
    <div class="grid2"><label class="field">Mulai <input type="datetime-local" bind:value={s.starts_at} /></label><label class="field">Selesai <input type="datetime-local" bind:value={s.ends_at} /></label>
      <label class="field">Bekukan scoreboard <input type="datetime-local" bind:value={s.freeze_at} /><small>Skor setelah waktu ini hanya terlihat oleh admin.</small></label></div></div></details></section>
  <section class="panel stack"><h2>Peserta</h2>
    <label class="check"><input type="checkbox" bind:checked={s.registration_open} /> Pendaftaran dibuka</label>
    <label class="check"><input type="checkbox" bind:checked={s.team_mode} /> Mode tim</label>
    <div class="grid2">{#if s.team_mode}<label class="field">Anggota maksimal per tim <input type="number" min="1" max="50" bind:value={s.max_team_size} required /></label>{/if}
      <label class="field">Scoreboard <select bind:value={s.scoreboard}><option value="users">Semua peserta yang login</option><option value="hidden">Hanya admin</option></select></label>
      <label class="field">Batas flag salah per menit <input type="number" min="1" max="1000" bind:value={s.wrong_per_minute} required /></label></div></section>
  <div><button class="btn primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan pengaturan'}</button></div>
</form>
<form class="panel stack" onsubmit={saveHook}><h2>Kabar ke Discord</h2>
  {#if hook === 'missing'}<p class="note warn">Jalankan <code>20261225100000_discord_webhook.sql</code> di Supabase dulu.</p>
  {:else}<p>Soal baru (dengan tag role), perubahan soal, dan first blood dikabarkan ke channel Discord. Flag, hint, dan soal tersembunyi tidak pernah dikirim.</p>
    {#if hook}<p class="note good">Webhook tersambung.</p>{/if}
    <label class="field">URL webhook <input class="mono" type="password" autocomplete="off" bind:value={hookUrl} required placeholder="https://discord.com/api/webhooks/…" /><small>Rahasia. Setelah disimpan tidak ditampilkan lagi.</small></label>
    <div class="row"><button class="btn primary">{hook ? 'Ganti webhook' : 'Simpan webhook'}</button>{#if hook}<button type="button" class="btn" disabled={sending} onclick={testHook}>{sending ? 'Mengirim…' : 'Tes kirim'}</button><button type="button" class="btn danger" onclick={dropHook}>Putuskan</button>{/if}</div>{/if}</form>
<form class="panel stack" onsubmit={reset}><h2>Reset progres</h2><p>Menghapus semua submission, solve, pembelian hint, dan poin manual. Akun, tim, dan soal tetap ada. Berguna setelah uji coba. Tidak bisa dibatalkan.</p>
  <div class="row"><input bind:value={word} placeholder="Ketik RESET" aria-label="Ketik RESET untuk konfirmasi" style="width: 12rem" /><button class="btn danger" disabled={word !== 'RESET'}>Reset progres</button></div></form>

<style>summary { cursor: pointer; font-weight: 700; }</style>
