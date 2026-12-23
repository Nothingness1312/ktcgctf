<script>
  import HowTo from '../ui/HowTo.svelte'
  import Skeleton from '../ui/Skeleton.svelte'
  import { accountHref, app, isAdmin, phase } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { DIFF, countdown, md, num, when } from '../lib/format.js'
  import { level } from '../lib/brand.js'
  import Avatar from '../ui/Avatar.svelte'
  import CatIcon from '../ui/CatIcon.svelte'
  import CategoryProgress from '../ui/CategoryProgress.svelte'
  import News from '../ui/News.svelte'

  let list = $state(null), acc = $state(null), feed = $state([]), friends = $state(null), error = $state('')
  const me = $derived(app.me)
  rpc('list_challenges').then((d) => (list = d)).catch((e) => { list = []; error = e.message })
  if (app.me.account_id && !isAdmin()) rpc('get_account', { p_id: app.me.account_id }).then((d) => (acc = d)).catch(() => {})

  rpc('list_friends').then((d) => (friends = d.filter((f) => f.status === 'friends').slice(0, 5))).catch(() => {})

  // Diam saja bila scoreboard disembunyikan panitia.
  rpc('recent_solves').then((d) => (feed = d)).catch(() => {})

  const done = $derived((list ?? []).filter((c) => c.solved).length)
  const lv = $derived(level(done, list?.length ?? 0))
  const cats = $derived([...new Set((list ?? []).map((c) => c.category))].map((name) => { const a = list.filter((c) => c.category === name); return { name, total: a.length, done: a.filter((c) => c.solved).length } }))
  const ORDER = { easy: 0, medium: 1, hard: 2, insane: 3 }
  const next = $derived((list ?? []).filter((c) => !c.solved && !c.locked).sort((a, b) => ORDER[a.difficulty] - ORDER[b.difficulty] || b.solves - a.solves).slice(0, 4))
  const recent = $derived((acc?.events ?? []).filter((e) => e.kind === 'solve').slice(0, 5))
</script>

<div class="stack" style="gap: 1.4rem">
  <section class="panel hi">
    <Avatar name={me.username} url={me.avatar} size={84} />
    <div class="who"><h1>{me.username}</h1>
      {#if isAdmin()}<p class="muted">Admin. Kiriman flag-mu hanya untuk tes dan tidak masuk skor.</p>
      {:else}<p class="muted"><b class="lv">{lv.title}</b>{#if me.team}, tim {me.team.name}{/if}</p>
        <div class="bar" role="progressbar" aria-label="Progres semua challenge" aria-valuenow={Math.round(lv.pct)}><i style="width: {lv.pct}%"></i></div>
        <p class="help">{!list ? 'Mengambil progres…' : lv.next ? `${lv.next.need} soal lagi untuk naik ke ${lv.next.title}` : list?.length ? 'Semua challenge sudah selesai.' : 'Belum ada challenge yang dibuka.'}</p>{/if}</div>
    <a class="btn primary big" href={isAdmin() ? '/admin' : '/challenges'}>{isAdmin() ? 'Buka admin panel' : 'Kerjakan challenge'}</a>
  </section>

  {#if app.config.team_mode && !me.team && !isAdmin()}<p class="note warn">Di sini mainnya bertim. <a href="/profile">Buat atau gabung tim</a> supaya bisa submit flag.</p>{/if}
  {#if phase() === 'before'}<p class="note warn">Challenge dibuka dalam {countdown(Date.parse(app.config.starts_at) - app.now)}.</p>{/if}
  {#if error}<p class="note bad">{error}</p>{/if}

  {#if !isAdmin() && list && !done}<section class="stack"><h2>Cara mendapatkan flag</h2><HowTo /></section>{/if}
  {#if !list}<Skeleton kind="dashboard" />{:else}
  {#if !isAdmin()}<dl class="stats">
    <div class="stat"><dt>Poin</dt><dd>{num(me.score)}</dd></div>
    <div class="stat"><dt>Peringkat</dt><dd>{acc?.rank ? '#' + acc.rank : '–'}</dd></div>
    <div class="stat"><dt>Challenge selesai</dt><dd>{done} <small>/ {list?.length ?? 0}</small></dd></div>
    <div class="stat"><dt>First blood</dt><dd>{acc?.bloods ?? 0}</dd></div>
  </dl>{/if}

  <div class="cols">
    <div class="stack" style="gap: 1.4rem">
      {#if next.length}<section class="panel stack"><div class="row between"><h2>Lanjut ke soal ini</h2><a href="/challenges">Semua challenge</a></div>
        <div>{#each next as c (c.id)}<a class="it" href="/challenges?id={c.id}"><CatIcon name={c.category} size={38} /><span class="g"><b class="t">{c.title}</b><small>{c.category}, <span class="d-{c.difficulty}">{DIFF[c.difficulty].toLowerCase()}</span></small></span><b class="p">{num(c.value)}</b></a>{/each}</div></section>{/if}
      {#if recent.length}<section class="panel stack"><h2>Solve terbaru</h2>
        <div>{#each recent as e}<div class="it"><CatIcon name={e.category} size={38} /><span class="g"><b>{e.title}</b><small>{when(e.at)}</small></span><b class="p good">+{e.points}</b></div>{/each}</div></section>{/if}
      {#if feed.length}<section class="panel stack"><h2>Aktivitas terbaru</h2>
        <div>{#each feed as f}<div class="it"><Avatar name={f.name} url={f.avatar} size={38} /><span class="g"><span class="ln"><a href={accountHref(f)}>{f.name}</a> menyelesaikan <strong>{f.title}</strong></span><small>{f.category}, {when(f.at)}</small></span>{#if f.blood}<span class="tag bad">First blood</span>{/if}</div>{/each}</div></section>{/if}
      {#if !next.length && !recent.length && list}<section class="panel empty">Challenge akan muncul di sini begitu dibuka.</section>{/if}
    </div>
    <div class="stack" style="gap: 1.4rem">
      {#if cats.length}<section class="panel stack"><h2>Jenis celah</h2><CategoryProgress items={cats} /></section>{/if}
      {#if friends}<section class="panel stack"><div class="row between"><h2>Teman</h2><a href="/friends">{me.friend_requests ? `${me.friend_requests} permintaan baru` : 'Kelola'}</a></div>
        {#if friends.length}<div>{#each friends as f (f.id)}<a class="it" href="/u/{f.username}"><Avatar name={f.username} url={f.avatar} size={36} /><span class="g"><b class="t">{f.username}</b><small>{f.team ?? (f.rank ? `Peringkat ${f.rank}` : 'Belum ada solve')}</small></span>{#if f.score != null}<b class="p">{num(f.score)}</b>{/if}</a>{/each}</div>
        {:else}<p class="muted">Belum ada teman. <a href="/friends">Cari peserta lain</a> untuk membandingkan skor.</p>{/if}</section>{/if}
      <News />
      {#if app.config.rules_md}<section class="panel stack"><h2>Aturan main</h2><div class="prose">{@html md(app.config.rules_md)}</div></section>{/if}
    </div>
  </div>
  {/if}
</div>

<style>
  .hi { display: flex; flex-wrap: wrap; align-items: center; gap: 1.6rem; padding: 1.8rem; box-shadow: 8px 8px 0 var(--ink); margin-bottom: .6rem; } .who { flex: 1 1 16rem; min-width: 0; display: grid; gap: .4rem; } .who .bar { max-width: 28rem; } .lv { background: var(--lime); color: var(--ink); padding: .05rem .45rem; }
  .ln { display: block; font-size: 1.05rem; overflow-wrap: anywhere; } .ln a { font-weight: 700; } .ln strong { font-weight: 700; }
  .cols { display: grid; gap: 1.4rem; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); align-items: start; }
  .it { display: flex; align-items: center; gap: 1rem; padding: .75rem .6rem; margin: 0 -.6rem; color: var(--ink); text-decoration: none; } .it + .it { border-top: 1px solid var(--hair); } a.it:hover { background: var(--sunk); color: var(--ink); } .g { flex: 1; min-width: 0; line-height: 1.35; } .g b { display: block; font-weight: 700; font-size: 1.08rem; } .t { color: var(--link); text-decoration: underline 2px; text-underline-offset: 3px; } small { color: var(--muted); font-size: .9rem; } .p { font-size: 1.35rem; font-weight: 800; letter-spacing: -.02em; }
  @media (max-width: 1000px) { .cols { grid-template-columns: minmax(0, 1fr); } }
</style>
