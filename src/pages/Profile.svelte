<script>
  import { untrack } from 'svelte'
  import { ask, app, toast, attempt, loadMe, isAdmin } from '../lib/state.svelte.js'
  import { rpc, q, sb, errText } from '../lib/supabase.js'
  import Avatar from '../ui/Avatar.svelte'

  const FIELDS = ['bio', 'website', 'avatar']
  const pick = (m) => Object.fromEntries(FIELDS.map((k) => [k, m?.[k] ?? '']))
  // base = isi terakhir dari server. Kolom yang tidak diubah selalu mengikuti server,
  // supaya tab atau HP lain yang halamannya sudah usang tidak menimpa foto dan bio.
  let base = pick(app.me)
  const p = $state(pick(app.me))
  function sync(m) {
    const now = pick(m)
    for (const k of FIELDS) if (p[k] === base[k]) p[k] = now[k]
    base = now
  }
  $effect(() => { const m = app.me; if (m) untrack(() => sync(m)) })
  async function saveProfile() {
    const m = await rpc('me')
    if (!m) throw new Error('Sesi berakhir. Masuk lagi, lalu simpan ulang.')
    sync(m)
    await rpc('update_profile', { p_bio: p.bio, p_website: p.website, p_avatar: p.avatar })
    // Server merapikan spasi; samakan dulu supaya kolom kembali dianggap belum diubah.
    for (const k of FIELDS) p[k] = p[k].trim()
    base = { ...p }
  }
  let current = $state(''), password = $state(''), again = $state(''), pwError = $state(''), teamName = $state(''), code = $state(''), busy = $state(false)
  const me = $derived(app.me), team = $derived(app.me?.team)
  const captain = $derived(team?.captain_id === me?.id)

  async function act(fn, msg) {
    busy = true
    const ok = await attempt(async () => { await fn(); await loadMe() }, msg)
    busy = false
    return ok
  }
  const form = (fn) => (e) => { e.preventDefault(); fn() }
  async function changePassword() {
    pwError = ''
    if (password !== again) return (pwError = 'Password baru dan ulangannya tidak sama.')
    if (password === current) return (pwError = 'Password baru harus berbeda dari yang lama.')
    busy = true
    try {
      // Periksa password lama dulu, lalu kirim lagi supaya server ikut memeriksanya bila opsinya dinyalakan.
      const { error } = await sb.auth.signInWithPassword({ email: app.session.user.email, password: current })
      if (error) throw new Error(/invalid login/i.test(error.message) ? 'Password lama salah.' : errText(error))
      await q(sb.auth.updateUser({ password, current_password: current }))
      current = password = again = ''
      toast('Password diganti.', 'good')
    } catch (e) { pwError = e.message }
    busy = false
  }
  const leave = async () => (await ask(team.members.length === 1 ? 'Keluar dan bubarkan tim ini?' : 'Keluar dari tim?')) && act(() => rpc('remove_member', { p_user: me.id }), 'Kamu keluar dari tim.')
  const kick = async (m) => (await ask(`Keluarkan ${m.username} dari tim?`)) && act(() => rpc('remove_member', { p_user: m.id }), `${m.username} dikeluarkan.`)
</script>

{#if !me}<div class="empty stack"><h1>Kamu belum masuk</h1><p><a class="btn primary" href="/login">Masuk</a></p></div>
{:else}
<div class="stack" style="gap: 1.5rem">
  <div class="row between"><h1>Akun</h1><a class="btn" href="/u/{me.username}">Lihat profil publik</a></div>
  <div class="cols">
    {#if app.config.team_mode && !isAdmin()}
      <section class="panel stack">
        {#if team}
          <h2>Tim {team.name}</h2>
          {#if team.banned}<p class="note bad">Tim ini diblokir panitia.</p>{/if}
          <ul>{#each team.members as m (m.id)}<li class="row between"><span class="row"><Avatar name={m.username} url={m.avatar} /><a href="/u/{m.username}">{m.username}</a> {#if m.id === team.captain_id}<span class="tag">Kapten</span>{/if}</span>
            {#if captain && m.id !== me.id && !team.locked}<button class="btn small danger" disabled={busy} onclick={() => kick(m)}>Keluarkan</button>{/if}</li>{/each}</ul>
          <p class="help">{team.members.length} dari {app.config.max_team_size} anggota.</p>
          <div class="field">Kode undangan
            <div class="row"><code class="mono code">{team.invite_code}</code>
              <button class="btn small" onclick={() => attempt(() => navigator.clipboard.writeText(team.invite_code), 'Kode tersalin.')}>Salin</button>
              {#if captain}<button class="btn small" disabled={busy} onclick={() => act(() => rpc('rotate_invite'), 'Kode diganti. Kode lama tidak berlaku lagi.')}>Ganti kode</button>{/if}</div>
            <small>Siapa pun yang punya kode ini bisa bergabung.</small></div>
          {#if team.locked}<p class="help">Anggota tidak bisa keluar karena tim sudah mulai mengerjakan soal.</p>
          {:else}<div><button class="btn danger" disabled={busy} onclick={leave}>{team.members.length === 1 ? 'Bubarkan tim' : 'Keluar dari tim'}</button></div>{/if}
        {:else}
          <h2>Tim</h2>
          <form class="stack" onsubmit={form(() => act(() => rpc('join_team', { p_code: code }), 'Berhasil bergabung.'))}>
            <label class="field">Kode undangan <input class="mono" bind:value={code} required autocomplete="off" /></label>
            <div><button class="btn primary" disabled={busy}>Gabung tim</button></div></form>
          <hr />
          <form class="stack" onsubmit={form(() => act(() => rpc('create_team', { p_name: teamName }), 'Tim dibuat.'))}>
            <label class="field">Nama tim baru <input bind:value={teamName} required minlength="2" maxlength="32" /></label>
            <div><button class="btn" disabled={busy}>Buat tim</button></div></form>
        {/if}
      </section>
    {/if}
    <form class="panel stack" onsubmit={form(() => act(saveProfile, 'Profil tersimpan.'))}>
      <h2>Profil</h2>
      <div class="ph"><Avatar name={me.username} url={p.avatar.trim()} size={84} />
        <label class="field">Tautan foto profil <input type="url" bind:value={p.avatar} placeholder="https://…/foto.png" maxlength="500" pattern="https://.*" title="Harus diawali https://" /><small>Tautan langsung ke gambar, diawali https://. Kosongkan untuk memakai inisial.</small></label></div>
      <label class="field">Bio <textarea bind:value={p.bio} maxlength="300"></textarea></label>
      <label class="field">Website <input type="url" bind:value={p.website} placeholder="https://" maxlength="200" /></label>
      <div><button class="btn primary" disabled={busy}>Simpan profil</button></div>
    </form>
    <form class="panel stack" onsubmit={form(changePassword)}>
      <h2>Ganti password</h2>
      <input type="email" autocomplete="username" value={app.session?.user.email} hidden />
      <label class="field">Password lama <input type="password" bind:value={current} required autocomplete="current-password" /></label>
      <label class="field">Password baru <input type="password" bind:value={password} required minlength="8" autocomplete="new-password" /><small>Minimal 8 karakter.</small></label>
      <label class="field">Ulangi password baru <input type="password" bind:value={again} required minlength="8" autocomplete="new-password" /></label>
      {#if pwError}<p class="note bad" role="alert">{pwError}</p>{/if}
      <div><button class="btn primary" disabled={busy}>Ganti password</button></div>
    </form>
  </div>
</div>{/if}

<style>
  .cols { display: grid; gap: 1rem; align-items: start; grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr)); }
  .ph { display: flex; gap: 1.1rem; align-items: start; } .ph .field { flex: 1; min-width: 0; }
  ul { list-style: none; margin: 0; padding: 0; } li { padding: .5rem 0; border-bottom: 1px solid var(--line); min-height: 3rem; }
  .code { background: var(--sunk); padding: .3rem .6rem; border-radius: 4px; } hr { width: 100%; border: 0; border-top: 1px solid var(--line); margin: 0; }
</style>
