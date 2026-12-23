<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app, isAdmin, accountHref } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { num, when, download } from '../lib/format.js'
  import ScoreChart from '../ui/ScoreChart.svelte'

  import Avatar from '../ui/Avatar.svelte'

  let data = $state(null), error = $state(''), search = $state('')
  const rows = $derived((data?.rows ?? []).filter((r) => r.name.toLowerCase().includes(search.toLowerCase())))
  const load = async () => { try { data = await rpc('get_scoreboard'); error = '' } catch (e) { error = e.message } }
  $effect(() => {
    app.me?.id
    load()
    const t = setInterval(() => document.hidden || load(), 30_000)
    return () => clearInterval(t)
  })
  function csv() {
    // Awalan ' mencegah nama seperti "=cmd()" dijalankan sebagai formula di Excel.
    const cell = (x) => `"${String(x ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`
    download('papan-skor.csv', [['rank', 'name', 'score', 'solves', 'last_solve'], ...data.rows.map((r) => [r.rank, r.name, r.score, r.solves, r.last_solve])].map((r) => r.map(cell).join(',')).join('\n'), 'text/csv')
  }
</script>

<div class="stack" style="gap: 1.5rem">
  <div class="row between"><h1>Scoreboard</h1><a class="btn" href="/shame">Wall of Shame</a>{#if isAdmin() && data}<button class="btn small" onclick={csv}>Ekspor CSV</button>{/if}</div>
  {#if error}<p class="note bad">{error}</p>{/if}
  {#if app.config.frozen}<p class="note warn">{isAdmin() ? 'Papan skor dibekukan untuk peserta. Kamu melihat data langsung.' : `Papan skor dibekukan sejak ${when(app.config.freeze_at)}. Hasil akhir diumumkan panitia.`}</p>{/if}
  {#if data?.rows.length}
    <div class="podium">{#each data.rows.slice(0, 3) as r (r.id)}
      <a class="w p{r.rank}" href={accountHref(r)}><span class="no">{r.rank}</span><span class="g"><b class="nm">{r.name}</b><span>{num(r.score)} pts, {r.solves} solve</span></span></a>{/each}</div>
    {#if data.events.length > 1}<ScoreChart {data} until={app.config.ends_at && Date.parse(app.config.ends_at) < app.now ? Date.parse(app.config.ends_at) : null} />{/if}
    <input type="search" placeholder={app.config.team_mode ? 'Cari tim' : 'Cari peserta'} aria-label="Cari" bind:value={search} style="max-width: 22rem" />
    <div class="table"><table>
      <thead><tr><th class="n" style="width: 4rem">#</th><th>{app.config.team_mode ? 'Tim' : 'Peserta'}</th><th class="n">Solve</th><th class="n hide">Solve terakhir</th><th class="n">Skor</th></tr></thead>
      <tbody>{#each rows as r (r.id)}
        <tr class={{ me: r.id === app.me?.account_id }}><td class={["n rank", { top: r.rank <= 3 }]}>{r.rank}</td><td class="name"><span><Avatar name={r.name} url={r.avatar} /><a href={accountHref(r)}>{r.name}</a></span></td><td class="n">{r.solves}</td><td class="n hide muted">{when(r.last_solve)}</td><td class="n"><b>{num(r.score)}</b></td></tr>
      {:else}<tr><td colspan="5" class="empty">Tidak ditemukan.</td></tr>{/each}</tbody>
    </table></div>
  {:else if data}<p class="empty">Belum ada yang mencetak poin.</p>
  {:else if !error}<Skeleton kind="board" />{/if}
</div>

<style>
  .podium { display: grid; grid-template-columns: 1.5fr 1.15fr 1fr; border: var(--b); box-shadow: 8px 8px 0 var(--ink); }
  .w { display: flex; align-items: end; gap: 1rem; padding: 1.1rem 1.2rem; color: var(--ink); text-decoration: none; min-width: 0; min-height: 10rem; } .w + .w { border-left: var(--b); } .p1, .p1:hover { background: var(--lime); color: var(--ink); } .p2, .p2:hover { background: #62e6ff; color: var(--ink); } .p3, .p3:hover { background: #ff9de6; color: var(--ink); } .w:hover .nm { text-decoration: underline 3px; }
  .no { font-size: 8rem; font-weight: 800; line-height: .72; letter-spacing: -.06em; } .p2 .no { font-size: 6rem; } .p3 .no { font-size: 4.6rem; } .g { min-width: 0; font-weight: 600; line-height: 1.25; } .nm { display: block; font-size: 1.5rem; font-weight: 800; letter-spacing: -.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .me td, .me:hover td { background: var(--warn-bg); } .rank { color: var(--muted); font-weight: 700; } .top { color: var(--ink); font-weight: 800; font-size: 1.2rem; }
  .name { font-weight: 700; overflow-wrap: anywhere; } .name span { display: flex; align-items: center; gap: .8rem; }
  @media (max-width: 760px) { .podium { grid-template-columns: minmax(0, 1fr); } .w { min-height: 0; align-items: center; } .w + .w { border-left: 0; border-top: var(--b); } .w .no { font-size: 3.6rem; width: 3rem; } }
  @media (max-width: 600px) { .hide { display: none; } }
</style>
