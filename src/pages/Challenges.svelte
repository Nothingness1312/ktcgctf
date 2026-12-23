<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app, phase, isAdmin, go } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { countdown, num, DIFF } from '../lib/format.js'
  import { cat as cls, slug } from '../lib/brand.js'
  import CatIcon from '../ui/CatIcon.svelte'
  import ChallengeDialog from './ChallengeDialog.svelte'

  let list = $state(null), error = $state('')
  let search = $state(''), cat = $state(''), diff = $state(''), status = $state(''), sort = $state('')
  const ph = $derived(phase())
  const needTeam = $derived(app.config.team_mode && app.me && !app.me.team && !isAdmin())
  const cats = $derived([...new Set((list ?? []).map((c) => c.category))])
  const SORT = { easy: (a, b) => a.value - b.value, points: (a, b) => b.value - a.value, solves: (a, b) => b.solves - a.solves }
  const shown = $derived((list ?? []).filter((c) => (!cat || c.category === cat) && (!diff || c.difficulty === diff) && (!status || (status === 'done') === c.solved)
    && c.title.toLowerCase().includes(search.toLowerCase())).sort(SORT[sort] ?? (() => 0)))
  const current = $derived(list?.find((c) => c.id === app.query.get('id')))
  const done = (k) => (list ?? []).filter((c) => c.solved && (!k || c.category === k)).length
  const total = (k) => (list ?? []).filter((c) => !k || c.category === k).length

  async function load() {
    try { list = await rpc('list_challenges'); error = '' } catch (e) { error = e.message }
  }
  const started = $derived(ph !== 'before')
  const uid = $derived(app.me?.id)
  $effect(() => {
    started
    if (!uid) return
    load()
    const t = setInterval(() => document.hidden || load(), 45_000)
    return () => clearInterval(t)
  })
</script>

{#if !app.me}
  <div class="empty stack"><h1>Masuk untuk melihat soal</h1>
    <div class="row" style="justify-content: center"><a class="btn primary" href="/login">Masuk</a>{#if app.config.registration_open}<a class="btn" href="/register">Daftar</a>{/if}</div></div>
{:else if ph === 'before' && !isAdmin()}
  <div class="empty stack"><h1>Soal dibuka dalam</h1><p class="big">{countdown(Date.parse(app.config.starts_at) - app.now)}</p>
    {#if needTeam}<p>Sambil menunggu, <a href="/profile">buat atau gabung tim</a> dulu.</p>{/if}</div>
{:else}
  <div class="stack" style="gap: 1.5rem">
    <div class="row between"><h1>Challenges</h1>{#if list?.length && !isAdmin()}<p class="muted">{done()} dari {total()} selesai</p>{/if}</div>
    {#if needTeam}<p class="note warn">Kamu belum punya tim, jadi belum bisa mengirim flag. <a href="/profile">Buat atau gabung tim</a></p>{/if}
    {#if app.config.frozen && !isAdmin()}<p class="note">Papan skor dibekukan. Nilai dan jumlah solve di bawah adalah data saat pembekuan.</p>{/if}
    {#if error}<p class="note bad">{error} <button class="btn small" onclick={load}>Coba lagi</button></p>{/if}
    {#if list?.length}
      <div class="tabs" role="group" aria-label="Kategori">
        {#each ['', ...cats] as k (k)}<button aria-pressed={cat === k} onclick={() => (cat = k)}>{#if k}<CatIcon name={k} size={24} />{/if}{k || 'Semua'}<span class="muted">{total(k)}</span></button>{/each}
      </div>
      <div class="filters">
        <input type="search" placeholder="Cari challenge" aria-label="Cari challenge" bind:value={search} />
        <select bind:value={diff} aria-label="Kesulitan"><option value="">Semua tingkat</option>{#each Object.entries(DIFF) as [k, v]}<option value={k}>{v}</option>{/each}</select>
        <select bind:value={status} aria-label="Status"><option value="">Semua status</option><option value="todo">Belum selesai</option><option value="done">Selesai</option></select>
        <select bind:value={sort} aria-label="Urutkan"><option value="">Urutan bawaan</option><option value="easy">Poin terendah</option><option value="points">Poin tertinggi</option><option value="solves">Solve terbanyak</option></select>
      </div>
      <div class="tiles">
        {#each shown as c (c.id)}
          <button class={['tile', { solved: c.solved, locked: c.locked }]} onclick={() => go('/challenges?id=' + c.id)}>
            <span class="tb mono" style="background: {c.locked ? 'var(--hair)' : cls(c.category).color}"><span>/{slug(cls(c.category).code)}/{slug(c.title)}</span>{#if c.solved}<b>200 OK</b>{:else if c.locked}<b>403</b>{/if}</span>
            <span class="bd"><span class="title">{c.title}</span><span class="muted">{c.category}{#if c.state === 'hidden'} <span class="tag">Tersembunyi</span>{/if}</span></span>
            <span class="ft"><b class="pts">{num(c.value)}</b><span><b class="d-{c.difficulty}">{DIFF[c.difficulty]}</b><br />{num(c.solves)} solve</span></span>
          </button>
        {:else}<p class="empty">Tidak ada challenge yang cocok dengan filter.</p>{/each}
      </div>
    {:else if !list && !error}<Skeleton kind="tiles" rows={8} />
    {:else if !error}<p class="empty">Belum ada soal yang dibuka.</p>{/if}
  </div>
{/if}

{#if current}{#key current.id}<ChallengeDialog c={current} {needTeam} reload={load} onclose={() => go('/challenges')} />{/key}{/if}

<style>
  .big { font-size: clamp(2.4rem, 9vw, 5rem); font-weight: 800; letter-spacing: -.03em; color: var(--ink); font-variant-numeric: tabular-nums; }
  .tabs { display: flex; flex-wrap: wrap; gap: .5rem; } .tabs button { display: flex; align-items: center; gap: .55rem; min-height: 2.6rem; padding: .25rem .8rem .25rem .5rem; border: 2px solid var(--ink); background: #fff; font-weight: 700; white-space: nowrap; cursor: pointer; } .tabs button:first-child { padding-left: .8rem; }
  .tabs button:hover { background: var(--sunk); } .tabs button[aria-pressed='true'] { background: var(--ink); color: #fff; } .tabs button[aria-pressed='true'] .muted { color: #c9c9d6; }
  .filters { display: grid; gap: .6rem; grid-template-columns: minmax(0, 1fr) repeat(3, 11rem); }
  .tiles { display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); }
  .tile { display: flex; flex-direction: column; padding: 0; text-align: left; background: #fff; border: var(--b); box-shadow: 6px 6px 0 var(--ink); cursor: pointer; min-width: 0; transition: transform .1s, box-shadow .1s; } .tile:hover { transform: translate(-3px, -3px); box-shadow: 9px 9px 0 var(--ink); } .tile:active { transform: translate(6px, 6px); box-shadow: none; }
  .tb { display: flex; align-items: center; justify-content: space-between; gap: .6rem; padding: .55rem .8rem; border-bottom: var(--b); min-height: 2.6rem; font-size: .78rem; } .tb > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tb b { background: var(--ink); color: var(--lime); padding: .1rem .45rem; white-space: nowrap; }
  .bd { flex: 1; display: grid; gap: .3rem; align-content: start; padding: 1.1rem 1rem 1.6rem; } .title { font-size: 1.6rem; font-weight: 800; line-height: 1.08; letter-spacing: -.02em; color: var(--link); text-decoration: underline 3px; text-underline-offset: 4px; overflow-wrap: anywhere; }
  .solved .title { color: var(--visited); } .solved { background: #f3e8ff; } .locked { background: var(--sunk); box-shadow: none; } .locked .title { color: var(--muted); text-decoration: none; }
  .ft { display: flex; justify-content: space-between; align-items: end; padding: 0 1rem .9rem; font-size: .92rem; line-height: 1.3; text-align: right; } .pts { font-size: 2.6rem; line-height: .85; letter-spacing: -.04em; }
  @media (max-width: 860px) { .tabs { flex-wrap: nowrap; overflow-x: auto; } .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); } .filters input, .filters select:last-child { grid-column: 1 / -1; } }
</style>
