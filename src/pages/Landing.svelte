<script>
  import { app, phase } from '../lib/state.svelte.js'
  import { countdown, md, num, whenFull } from '../lib/format.js'
  import { CLASSES, tagline } from '../lib/brand.js'
  import { login, PARTS } from '../lib/sqli.js'
  import CatIcon from '../ui/CatIcon.svelte'
  import HowTo from '../ui/HowTo.svelte'
  import News from '../ui/News.svelte'

  const c = $derived(app.config)

  let user = $state('admin'), pass = $state(''), out = $state(null)
  const run = (e) => { e.preventDefault(); out = login(user, pass) }
</script>

<section class="hero"><div class="wrap">
  <div class="copy">
    <h1>Web ini bocor. Buktikan.</h1>
    <p>{tagline(c)} Main seperti bug bounty: celahnya nyata, laporkan temuanmu di Discord, dan flag diberikan kalau laporanmu valid.</p>
    {#if phase() === 'before'}<p>Dimulai dalam <b class="count">{countdown(Date.parse(c.starts_at) - app.now)}</b></p>{/if}
    <div class="row">{#if app.me}<a class="btn primary big" href="/challenges">Kerjakan soal</a><a class="btn big" href="/dashboard">Dashboard</a>{:else}{#if c.registration_open}<a class="btn primary big" href="/register">Daftar</a>{/if}<a class="btn big" href="/login">Masuk</a>{/if}</div>
    <p class="facts">{num(c.accounts)} {c.team_mode ? 'tim' : 'peserta'}{#if c.challenges !== null}, {num(c.challenges)} challenge{/if}, {c.team_mode ? `main bertim maksimal ${c.max_team_size} orang` : 'main sendiri'}.</p>
  </div>
  <form class="win" onsubmit={run} autocomplete="off">
    <div class="tb mono"><span>toko-kue.local/login</span>{#if out}<b class={{ ok: out.user }}>{out.error ? '500' : out.user ? '200 OK' : '401'}</b>{/if}</div>
    <div class="in">
      <p><b>Latihan.</b> Masuk sebagai admin tanpa tahu password-nya. Query di bawah berubah selagi kamu mengetik.</p>
      <div class="grid2"><label class="field">Username <input class="mono" bind:value={user} oninput={() => (out = null)} maxlength="80" autocapitalize="off" spellcheck="false" /></label>
        <label class="field">Password <input class="mono" bind:value={pass} oninput={() => (out = null)} maxlength="80" autocapitalize="off" spellcheck="false" /></label></div>
      <pre class="mono" aria-label="Query SQL">{PARTS[0]}<mark>{user}</mark>{PARTS[1]}<mark>{pass}</mark>{PARTS[2]}</pre>
      <div class="row between"><button class="btn primary">Login</button><details><summary>Hint</summary>Tanda <code class="mono">'</code> menutup string, dan <code class="mono">--</code> membuat sisa query jadi komentar.</details></div>
      <div role="status">{#if out?.error}<p class="note bad">SQL error: {out.error}. Servernya membocorkan error, jadi kamu di jalur yang benar.</p>
        {:else if out?.user === 'admin'}<p class="note good">Masuk sebagai admin. Itu SQL injection. {#if app.me}<a href="/challenges">Lanjut ke soal aslinya</a>{:else if c.registration_open}<a href="/register">Daftar untuk soal aslinya</a>{/if}</p>
        {:else if out?.user}<p class="note warn">Kamu masuk sebagai {out.user}, tapi yang dicari admin.</p>
        {:else if out}<p class="note bad">Username atau password salah.</p>{/if}</div>
    </div>
  </form>
</div></section>

<div class="wrap body">
  <section><h2>Cara mainnya</h2><p class="sub">Flag tidak ditemukan di target. Kamu mendapatkannya dengan melaporkan kerentanan.</p><HowTo /></section>
  <section><h2>Yang bakal kamu bobol</h2>
    <div class="ix">{#each CLASSES as [name, , color, ex, about]}<div style="--c: {color}"><CatIcon {name} size={40} /><h3>{name}</h3><p>{about}</p><code class="mono">{ex}</code></div>{/each}</div></section>
  {#if c.home_md || c.rules_md || c.starts_at || c.ends_at}<div class="cols">
    <div class="stack" style="gap: 2.4rem">
      {#if c.home_md}<div class="prose lead">{@html md(c.home_md)}</div>{/if}
      {#if c.starts_at || c.ends_at}<section class="stack"><h2>Jadwal</h2><p>{#if c.starts_at}Mulai {whenFull(c.starts_at)}.{/if} {#if c.ends_at}Selesai {whenFull(c.ends_at)}.{/if}</p></section>{/if}
    </div>
    {#if c.rules_md}<section class="stack"><h2>Aturan main</h2><div class="prose">{@html md(c.rules_md)}</div></section>{/if}
  </div>{/if}
  <News />
</div>
<footer><div class="wrap">Uji hanya target yang tertulis di dalam soal. Jangan merusak atau mengambil data.</div></footer>

<style>
  .wrap { max-width: 82.4rem; margin: 0 auto; padding: 0 1.2rem; }
  .hero { background: var(--link); color: #fff; border-bottom: var(--b); } .hero .wrap { display: grid; grid-template-columns: 1fr 1.05fr; gap: 3.5rem; align-items: center; padding-block: 4.5rem 5rem; }
  .copy { display: grid; gap: 1.6rem; } h1 { font-size: clamp(3.4rem, 8.4vw, 7.4rem); line-height: .86; letter-spacing: -.055em; } .copy p { font-size: 1.25rem; max-width: 32rem; line-height: 1.4; } .copy .facts { font-size: 1.02rem; } .count { background: var(--warn-bg); color: var(--ink); padding: 0 .4rem; font-variant-numeric: tabular-nums; }
  .win { min-width: 0; background: #fff; color: var(--ink); border: var(--b); box-shadow: 12px 12px 0 var(--ink); } .tb { display: flex; justify-content: space-between; align-items: center; min-height: 2.9rem; padding: .5rem 1rem; background: #62e6ff; border-bottom: var(--b); } .tb b { background: var(--bad-bg); border: 2px solid var(--ink); padding: .1rem .5rem; } .tb b.ok { background: var(--lime); }
  .in { display: grid; gap: 1.1rem; padding: 1.4rem; } pre { margin: 0; padding: 1rem; min-height: 6.4rem; background: var(--ink); color: #dfe3ff; white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.8; font-size: .86rem; } mark { background: var(--lime); color: var(--ink); padding: .1em 0; } summary { cursor: pointer; font-weight: 700; } details { flex: 1 1 12rem; }
  .body { padding-block: 4.5rem; display: grid; gap: 4.5rem; } .body h2 { font-size: clamp(2rem, 4.5vw, 3.2rem); letter-spacing: -.035em; margin-bottom: .4rem; }
  .sub { font-size: 1.2rem; margin-bottom: 1.2rem; }
  .ix { border: var(--b); background: #fff; margin-top: 1.2rem; } .ix > div { display: grid; grid-template-columns: 3.6rem 14rem minmax(0, 1fr) auto; gap: 1.3rem; align-items: center; padding: .8rem 1.1rem; } .ix > div + div { border-top: 2px solid var(--ink); } .ix > div:hover { background: var(--c); } h3 { font-size: 1.35rem; } .ix code { background: var(--ink); color: #fff; padding: .35rem .6rem; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr)); gap: 4rem; align-items: start; } .lead { font-size: 1.25rem; }
  footer { background: var(--ink); color: #fff; padding: 1.4rem 0; font-weight: 600; }
  @media (max-width: 960px) { .hero .wrap { grid-template-columns: minmax(0, 1fr); gap: 2.8rem; } .hero .wrap { padding-block: 2.8rem 3.4rem; } .win { box-shadow: 6px 6px 0 var(--ink); margin-right: 6px; } .ix > div { grid-template-columns: 3.4rem minmax(0, 1fr); gap: .4rem 1rem; } .ix p, .ix code { grid-column: 2; justify-self: start; overflow-wrap: anywhere; } }
</style>
