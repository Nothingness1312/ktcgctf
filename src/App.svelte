<script>
  import Shame from './pages/Shame.svelte'
  import Logo from './ui/Logo.svelte'
  import Confirm from './ui/Confirm.svelte'
  import Skeleton from './ui/Skeleton.svelte'
  import { app, boot, phase, isAdmin, go } from './lib/state.svelte.js'
  import { configured, rpc, sb } from './lib/supabase.js'
  import { countdown, num } from './lib/format.js'
  import { brandName } from './lib/brand.js'
  import Icon from './ui/Icon.svelte'
  import Landing from './pages/Landing.svelte'
  import Dashboard from './pages/Dashboard.svelte'
  import Auth from './pages/Auth.svelte'
  import Challenges from './pages/Challenges.svelte'
  import Scoreboard from './pages/Scoreboard.svelte'
  import Account from './pages/Account.svelte'
  import Profile from './pages/Profile.svelte'
  import User from './pages/User.svelte'
  import Friends from './pages/Friends.svelte'
  import Avatar from './ui/Avatar.svelte'

  boot()
  // Layar pembuka ada di index.html supaya tampil sebelum JS selesai diunduh.
  $effect(() => { if (!configured || app.ready) document.getElementById('boot')?.remove() })
  const ph = $derived(phase())
  const clock = $derived(
    ph === 'before' ? ['Dimulai dalam', countdown(Date.parse(app.config.starts_at) - app.now)]
    : ph === 'ended' ? ['Status', 'Sudah ditutup'] : ph === 'paused' ? ['Status', 'Sedang dijeda']
    : app.config?.ends_at ? ['Sisa waktu', countdown(Date.parse(app.config.ends_at) - app.now)] : null)
  const parts = $derived(app.path.split('/').filter(Boolean))
  const page = $derived(parts[0] ?? '')
  const authPages = ['login', 'register', 'forgot']
  const url = $derived(app.path + (app.query.size ? '?' + app.query : ''))
  const PRIVATE = ['dashboard', 'challenges', 'scoreboard', 'friends', 'profile', 'u', 'team', 'account', 'admin', 'shame']
  const known = $derived(['', 'shame', 'dashboard', 'challenges', 'scoreboard', 'friends', 'profile', ...authPages].includes(page) || (['u', 'team', 'account'].includes(page) && parts[1]) || (page === 'admin' && isAdmin()))
  // Belum login → halaman dalam dialihkan ke /login. Sudah login → login/daftar tidak bisa dibuka; harus keluar dulu.
  const redirect = $derived.by(() => {
    if (!app.ready || !app.config) return ''
    if (!app.me && PRIVATE.includes(page)) return page === 'dashboard' ? '/login' : '/login?next=' + encodeURIComponent(url)
    if (app.me && ['login', 'register', 'forgot'].includes(page)) {
      const next = app.query.get('next') ?? ''
      return /^\/(?![/\\])/.test(next) && PRIVATE.includes(next.split(/[/?]/)[1]) ? next : '/dashboard'
    }
    return ''
  })
  // Browser yang dikendalikan bot biasanya mengaku lewat navigator.webdriver atau user agent. Cukup sekali per muat halaman.
  let reported = false
  $effect(() => {
    if (!(navigator.webdriver || /headless|gptbot|chatgpt|claude|perplexity|puppeteer|playwright|selenium/i.test(navigator.userAgent)) || !app.me || isAdmin() || reported) return
    reported = true
    rpc('report_bot').catch(() => {})
  })
  $effect(() => { if (redirect) go(redirect, true) })
  const showBoard = $derived(app.config?.scoreboard !== 'hidden' || isAdmin())
  // URL seperti /u/%zz tidak boleh membuat halaman macet.
  const decode = (x) => { try { return decodeURIComponent(x) } catch { return x } }
  async function logout() {
    await sb.auth.signOut()
    go('/')
  }
</script>

{#snippet tab(href, icon, text, badge = 0)}
  <a {href} aria-current={app.path.startsWith(href) ? 'page' : undefined}><span class="ic"><Icon name={icon} size={18} />{#if badge}<b class="badge" title="{badge} permintaan teman">{badge}</b>{/if}</span>{text}</a>
{/snippet}
{#snippet content()}
  {#if app.me?.banned}<p class="note bad" style="margin-bottom: 1rem">Akunmu diblokir panitia.</p>{/if}
  {#if redirect}<Skeleton />
  {:else if page === ''}<Landing />
  {:else if authPages.includes(page)}<Auth mode={page} />
  {:else if page === 'dashboard'}<Dashboard />
  {:else if page === 'challenges'}<Challenges />
  {:else if page === 'scoreboard'}<Scoreboard />
  {:else if page === 'shame'}<Shame />
  {:else if page === 'friends'}<Friends />
  {:else if page === 'u' && parts[1]}{#key parts[1]}<User name={decode(parts[1])} />{/key}
  {:else if (page === 'team' || page === 'account') && parts[1]}{#key parts[1]}<Account id={parts[1]} />{/key}
  {:else if page === 'profile'}<Profile />
  {:else if page === 'admin' && isAdmin()}
    {#await import('./admin/Admin.svelte')}<Skeleton kind="dashboard" />
    {:then m}<m.default tab={parts[1] ?? 'overview'} />
    {:catch}<p class="empty">Gagal memuat panel admin. Muat ulang halaman.</p>{/await}
  {:else}<div class="empty stack"><h1>404 Not Found</h1><p>Halaman itu tidak ada di sini.</p><p><a href="/">Kembali ke beranda</a></p></div>{/if}
{/snippet}

{#if !configured}
  <main class="solo stack"><h1>Hubungkan ke Supabase</h1>
    <p>Salin <code class="mono">.env.example</code> menjadi <code class="mono">.env</code>, isi <code class="mono">VITE_SUPABASE_URL</code> dan <code class="mono">VITE_SUPABASE_KEY</code>, lalu jalankan ulang server. Langkah lengkapnya ada di README.</p></main>
{:else if app.ready && !app.config}
  <main class="solo stack"><h1>Gagal memuat platform</h1><p>{app.error}</p>
    <p class="muted">Jika baru memasang, pastikan migrasi SQL sudah dijalankan di project Supabase.</p>
    <div><button class="btn primary" onclick={() => location.reload()}>Coba lagi</button></div></main>
{:else if app.ready}
  <header>
    <div class="top">
      <a class="brand" href="/" aria-label="{brandName(app.config)}, beranda"><Logo size={34} /></a>
      <nav aria-label="Utama" class={{ dock: app.me }}>
        {#if app.me}
          {@render tab('/dashboard', 'grid', 'Dashboard')}
          {@render tab('/challenges', 'flag', 'Challenges')}
          {#if showBoard}{@render tab('/scoreboard', 'trophy', 'Scoreboard')}{/if}
          {@render tab('/shame', 'shame', 'Wall of Shame')}
          {@render tab('/friends', 'friends', 'Teman', app.me.friend_requests)}
          {@render tab('/profile', 'user', 'Akun')}
        {:else}
          {@render tab('/login', 'user', 'Masuk')}
          {#if app.config.registration_open}{@render tab('/register', 'arrow', 'Daftar')}{/if}
        {/if}
      </nav>
      {#if isAdmin()}<a class="adm" href="/admin" aria-current={page === 'admin' ? 'page' : undefined}><Icon name="shield" size={18} />Admin</a>{/if}
    </div>
    <div class="tool">
      <div class="url mono" aria-hidden="true"><b class={{ nf: !known, wait: app.pending }}>{app.pending ? '···' : known ? '200' : '404'}</b><span><i>{location.host}</i>{url}</span></div>
      {#if clock}<div class={['clock', ph]}>{clock[0]} <b>{clock[1]}</b></div>{/if}
      {#if app.me}<div class="me"><a class="who" href="/u/{app.me.username}"><Avatar name={app.me.username} url={app.me.avatar} size={32} />{app.me.username}</a><span class="pts">{isAdmin() ? 'admin' : num(app.me.score) + ' pts'}</span><button class="btn small" onclick={logout}>Keluar</button></div>{/if}
      {#if app.pending}<div class="load"></div>{/if}
    </div>
  </header>
  <main class={{ flush: page === '' }}>{@render content()}</main>
{/if}

<div class="toasts" role="status">{#each app.toasts as t (t.id)}<p class="note {t.kind === 'error' ? 'bad' : t.kind}">{t.text}</p>{/each}</div>

{#if app.ask}{#key app.ask}<Confirm />{/key}{/if}

<style>
  .solo { max-width: 40rem; margin: 0 auto; padding: 4rem 1.5rem; }
  header { background: var(--link); }
  .top { display: flex; align-items: end; gap: 1.4rem; min-height: 4.4rem; padding: 0 max(1.2rem, calc(50vw - 40rem)); }
  .brand { flex: 0 1 auto; padding-bottom: .62rem; color: #fff; text-decoration: none; min-width: 0; } .brand:hover { background: none; color: var(--lime); }
  nav { flex: 1; display: flex; gap: .2rem; } nav:not(.dock) { justify-content: flex-end; } nav a { display: flex; align-items: center; gap: .55rem; padding: .6rem .95rem .7rem .7rem; border: var(--b); border-color: transparent; border-bottom: 0; color: #fff; font-weight: 700; text-decoration: none; white-space: nowrap; outline-offset: -4px; outline-color: currentColor; }
  .ic { position: relative; display: grid; place-items: center; width: 1.95rem; height: 1.95rem; border: 2px solid transparent; }
  nav a:hover { background: none; color: #fff; } nav a:hover .ic { background: #fff; color: var(--ink); border-color: var(--ink); }
  nav a[aria-current] { background: #fff; color: var(--ink); border-color: var(--ink); margin-bottom: -3px; padding-bottom: calc(.7rem + 3px); position: relative; z-index: 1; } nav a[aria-current] .ic { background: var(--lime); color: var(--ink); border-color: var(--ink); }
  .adm { margin-bottom: .5rem; display: flex; align-items: center; gap: .5rem; padding: .4rem .85rem; background: var(--ink); color: #fff; border: var(--b); font-weight: 700; text-decoration: none; } .adm:hover, .adm[aria-current] { background: var(--lime); color: var(--ink); }
  .tool { position: relative; display: flex; align-items: center; gap: 1rem; background: #fff; border-block: var(--b); padding: .6rem max(1.2rem, calc(50vw - 40rem)); }
  .url { flex: 1; min-width: 0; display: flex; align-items: center; gap: .8rem; border: 2px solid var(--ink); background: var(--sunk); padding: .4rem .5rem; } .url span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .url i { font-style: normal; color: var(--muted); }
  .url b { background: var(--lime); padding: .1rem .45rem; } .url b { min-width: 3.1rem; text-align: center; } .url b.wait { background: var(--warn-bg); } .url b.nf { background: var(--bad-bg); }
  .badge { position: absolute; top: -.55rem; right: -.35rem; min-width: 1.35rem; padding: 0 .2rem; text-align: center; background: var(--bad-bg); color: var(--ink); border: 2px solid var(--ink); font-size: .75rem; line-height: 1.3; } .who { display: flex; align-items: center; gap: .6rem; font-weight: 700; color: var(--ink); } .who:hover { background: none; color: var(--link); }
  .load { position: absolute; inset: auto 0 -3px; height: 9px; border-block: 2px solid var(--ink); background: repeating-linear-gradient(90deg, var(--lime) 0 28px, var(--ink) 28px 32px) 0 0 / 32px 100%; animation: load .45s steps(8) infinite, show 1ms .14s both; } @keyframes load { to { background-position-x: 32px; } } @keyframes show { from { visibility: hidden; } }
  .clock { background: var(--warn-bg); border: 2px solid var(--ink); padding: .25rem .7rem; font-size: .92rem; white-space: nowrap; font-variant-numeric: tabular-nums; } .clock.ended, .clock.paused { background: var(--bad-bg); }
  .me { display: flex; align-items: center; gap: .7rem; white-space: nowrap; } .pts { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--link); }
  main { max-width: 82.4rem; margin: 0 auto; padding: 2.4rem 1.2rem 5rem; } main.flush { max-width: none; padding: 0; }
  .toasts { position: fixed; right: 1.2rem; bottom: 1.2rem; display: grid; gap: .6rem; max-width: min(24rem, calc(100vw - 2.4rem)); z-index: 10; } .toasts .note { box-shadow: 5px 5px 0 var(--ink); }
  @media (max-width: 760px) { .top { padding-inline: .7rem; gap: .8rem; min-height: 3.9rem; align-items: center; justify-content: space-between; } nav:not(.dock) { flex: none; gap: 0; align-self: end; } nav:not(.dock) a { font-size: .98rem; } nav:not(.dock) .ic { display: none; } nav:not(.dock) a { padding: .5rem .65rem .7rem; } .tool { flex-wrap: wrap; gap: .5rem .8rem; padding-inline: .7rem; } .url { flex-basis: 100%; } .me { flex: 1; } .me .btn { margin-left: auto; } main { padding: 1.6rem .9rem 4rem; } }
  /* Di layar sempit menu peserta pindah ke bawah, terjangkau jempol dan terlihat semua. */
  @media (max-width: 1279px) {
    .dock a[href='/shame'] { display: none; } /* di layar sempit dibuka dari Scoreboard */
    .dock { position: fixed; inset: auto 0 0; z-index: 5; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 0; background: #fff; border-top: var(--b); padding-bottom: env(safe-area-inset-bottom); }
    .dock a, .dock a[aria-current] { flex-direction: column; justify-content: center; gap: .1rem; margin: 0; padding: .4rem .1rem .45rem; border: 0; color: var(--ink); font-size: .76rem; } .dock a:hover { color: var(--ink); } .dock a[aria-current] { background: var(--lime); } .dock a[aria-current] .ic { background: #fff; }
    .brand, .adm { padding-block: .4rem; margin: 0; } .top:has(.dock) { align-items: center; justify-content: space-between; } header:has(.dock) ~ main { padding-bottom: 7rem; } header:has(.dock) ~ main.flush { padding-bottom: 4.2rem; } header:has(.dock) ~ .toasts { bottom: 5.2rem; }
  }
</style>
