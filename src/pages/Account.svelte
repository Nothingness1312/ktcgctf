<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { num, when } from '../lib/format.js'
  import CatIcon from '../ui/CatIcon.svelte'
  import Avatar from '../ui/Avatar.svelte'
  import CategoryProgress from '../ui/CategoryProgress.svelte'
  let { id } = $props()
  const KIND = { solve: 'Solve', blood: 'First blood', award: 'Penyesuaian panitia', hint: 'Hint' }
  const categories = (a) => [...new Set(a.events.filter((e) => e.kind === 'solve').map((e) => e.category))].sort()
  const uuid = $derived(/^[0-9a-f-]{36}$/i.test(id))
</script>

{#if !uuid}<p class="empty">Akun tidak ditemukan.</p>{:else}
{#await rpc('get_account', { p_id: id })}<Skeleton kind="profile" />
{:then a}
  {#if !a}<p class="empty">Akun tidak ditemukan.</p>{:else}
    <div class="stack" style="gap: 1.4rem">
      <section class="panel head"><Avatar name={a.name} size={84} /><div class="stack" style="gap: .35rem"><h1>{a.name}</h1>
        {#if a.members}<p class="muted">{#each a.members as u, i}{i ? ', ' : ''}<a href="/u/{u}">{u}</a>{/each}</p>{/if}{#if a.bio}<p class="bio">{a.bio}</p>{/if}
        {#if /^https?:\/\//i.test(a.website ?? '')}<p><a href={a.website} target="_blank" rel="noopener noreferrer nofollow">{a.website}</a></p>{/if}</div></section>
      <dl class="stats"><div class="stat"><dt>Peringkat</dt><dd>{a.rank ? '#' + a.rank : '–'}</dd></div><div class="stat"><dt>Poin</dt><dd>{num(a.score)}</dd></div><div class="stat"><dt>Solve</dt><dd>{a.events.filter((e) => e.kind === 'solve').length}</dd></div><div class="stat"><dt>First blood</dt><dd>{a.bloods}</dd></div></dl>
      {#if categories(a).length}<section class="panel stack"><h2>Solve per jenis celah</h2><CategoryProgress items={categories(a).map((name) => ({ name, done: a.events.filter((e) => e.kind === 'solve' && e.category === name).length }))} /></section>{/if}
      {#if app.config.frozen}<p class="note">Papan skor sedang dibekukan, jadi data ini mungkin bukan yang terbaru.</p>{/if}
      {#if a.events.length}
        <div class="table"><table><thead><tr><th>Soal</th><th>Jenis</th><th class="n">Waktu</th><th class="n">Poin</th></tr></thead>
          <tbody>{#each a.events as e}<tr><td><span class="t">{#if e.category}<CatIcon name={e.category} size={30} />{/if}<b>{e.title ?? '–'}</b></span></td><td>{KIND[e.kind]}</td><td class="n muted">{when(e.at)}</td><td class="n">{e.points > 0 ? '+' : ''}{e.points}</td></tr>{/each}</tbody></table></div>
      {:else}<p class="empty">Belum ada aktivitas.</p>{/if}
    </div>
  {/if}
{:catch e}<p class="note bad">{e.message}</p>{/await}{/if}

<style>
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: 1.5rem; }
  .t { display: flex; align-items: center; gap: .8rem; } .bio { max-width: 60ch; white-space: pre-line; overflow-wrap: anywhere; }
</style>
