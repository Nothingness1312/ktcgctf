<script>
  import { app, go, toast, loadMe } from '../lib/state.svelte.js'
  import { sb, q, rpc } from '../lib/supabase.js'

  import Logo from '../ui/Logo.svelte'

  let { mode } = $props()
  let email = $state(''), password = $state(''), username = $state('')
  let busy = $state(false), error = $state(''), sent = $state('')
  const T = {
    login: ['Masuk', 'Masuk'], register: ['Daftar', 'Buat akun'],
    forgot: ['Lupa password', 'Kirim tautan reset'], reset: ['Password baru', 'Simpan password'],
  }
  $effect(() => { mode; error = ''; sent = '' })

  async function submit(e) {
    e.preventDefault()
    busy = true; error = ''
    try {
      if (mode === 'login') {
        app.session = (await q(sb.auth.signInWithPassword({ email, password }))).session
        await loadMe()
      } else if (mode === 'register') {
        if (!(await rpc('username_available', { p_username: username }))) throw new Error('Username sudah dipakai.')
        const d = await q(sb.auth.signUp({ email, password, options: { data: { username: username.trim() }, emailRedirectTo: location.origin + '/dashboard' } }))
        if (d.session) { app.session = d.session; await loadMe() }
        else sent = `Kami mengirim tautan konfirmasi ke ${email}. Buka tautan itu untuk mengaktifkan akun.`
      } else if (mode === 'forgot') {
        await q(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/reset' }))
        sent = `Jika ${email} terdaftar, tautan reset sudah dikirim.`
      } else {
        await q(sb.auth.updateUser({ password }))
        app.recovery = false
        toast('Password tersimpan.', 'good'); go('/dashboard')
      }
    } catch (e) { error = e.message }
    busy = false
  }
</script>

<div class="stack box">
  <Logo size={34} />
  <h1>{T[mode][0]}</h1>
  {#if mode === 'register' && !app.config.registration_open}
    <p class="note warn">Pendaftaran sedang ditutup.</p>
  {:else if mode === 'reset' && !app.session}
    <p class="note warn">Tautan reset tidak valid atau kedaluwarsa. <a href="/forgot">Minta tautan baru</a></p>
  {:else if sent}
    <p class="note good">{sent}</p>
  {:else}
    <form class="stack" onsubmit={submit}>
      {#if mode === 'register'}
        <label class="field">Username
          <input bind:value={username} required minlength="3" maxlength="24" pattern={'[A-Za-z0-9_.\\-]+'} autocomplete="username" title="Huruf, angka, titik, garis bawah, atau strip" />
          <small>3–24 karakter: huruf, angka, titik, _ atau -. Tampil di scoreboard dan tidak bisa diganti.</small>
        </label>
      {/if}
      {#if mode !== 'reset'}
        <label class="field">Email <input type="email" bind:value={email} required autocomplete="email" /></label>
      {/if}
      {#if mode !== 'forgot'}
        <label class="field">Password
          <input type="password" bind:value={password} required minlength={mode === 'login' ? undefined : 8} autocomplete={mode === 'login' ? 'current-password' : 'new-password'} />
          {#if mode !== 'login'}<small>Minimal 8 karakter.</small>{/if}
        </label>
      {/if}
      {#if error}<p class="note bad" role="alert">{error}</p>{/if}
      <button class="btn primary" disabled={busy}>{busy ? 'Sebentar…' : T[mode][1]}</button>
    </form>
  {/if}
  <p class="muted">
    {#if mode === 'login'}<a href="/forgot">Lupa password?</a>{#if app.config.registration_open}&ensp;Belum punya akun? <a href="/register">Daftar</a>{/if}
    {:else}<a href="/login">Kembali ke halaman masuk</a>{/if}
  </p>
</div>

<style>.box { max-width: 27rem; margin: 2vh auto 0; gap: 1.3rem; padding: 2.2rem; background: #fff; border: var(--b); box-shadow: 10px 10px 0 var(--ink); }</style>
