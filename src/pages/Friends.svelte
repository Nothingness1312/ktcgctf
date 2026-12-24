<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { num, when } from '../lib/format.js'
  import Avatar from '../ui/Avatar.svelte'
  import FriendButton from '../ui/FriendButton.svelte'

  let list = $state(null), error = $state(''), query = $state(''), found = $state(null), hints = $state([]), seq = 0
  // Foto yang sudah diketahui tetap dipakai saat orangnya pindah daftar.
  const pics = new Map()
  const seen = (d) => { for (const f of d) if (f.avatar) pics.set(f.id, f.avatar); return d }
  const by = (s) => (list ?? []).filter((f) => f.status === s)
  async function load() { try { list = seen(await rpc('list_friends')); error = '' } catch (e) { error = e.message } }
  async function search() {
    const n = ++seq
    if (query.trim().length < 2) return (found = null)
    try { const d = await rpc('search_users', { p_query: query }); if (n === seq) found = seen(d) } catch (e) { error = e.message }
  }
  // Diam saja bila gagal; saran hanya pelengkap.
  const suggest = () => rpc('friend_suggestions').then((d) => (hints = seen(d))).catch(() => {})
  const refresh = () => Promise.all([load(), search(), suggest()])
  load(); suggest()
  $effect(() => { query; const t = setTimeout(search, 250); return () => clearTimeout(t) })
</script>

{#snippet person(f)}
  <li><Avatar name={f.username} url={f.avatar || pics.get(f.id)} size={44} /><span class="g"><a href="/u/{f.username}">{f.username}</a>{#if f.status === 'friends' && 'solves' in f}<small>{f.team ? f.team + ', ' : ''}{f.rank ? `peringkat ${f.rank}, ${f.solves} solve` : 'belum ada solve'}</small>{:else if 'mutual' in f}<small>{f.mutual ? `${f.mutual} teman yang sama` : `bergabung ${when(f.created_at)}`}</small>{/if}</span>
    {#if f.status === 'friends' && f.score != null}<b class="p">{num(f.score)}</b>{/if}<FriendButton user={f} onchange={refresh} /></li>
{/snippet}

<div class="stack" style="gap: 1.6rem">
  <h1>Teman</h1>
  {#if error}<p class="note bad">{error}</p>{/if}
  <section class="panel stack"><label class="field" for="fq">Cari peserta</label>
    <input id="fq" type="search" bind:value={query} placeholder="Ketik minimal 2 huruf username" autocomplete="off" />
    {#if found}{#if found.length}<ul>{#each found as f (f.id)}{@render person(f)}{/each}</ul>{:else}<p class="muted">Tidak ada peserta dengan nama itu.</p>{/if}{/if}</section>
  {#if by('incoming').length}<section class="panel stack new"><h2>Permintaan masuk</h2><ul>{#each by('incoming') as f (f.id)}{@render person(f)}{/each}</ul></section>{/if}
  {#if !list && !error}<Skeleton rows={4} />{/if}
  {#if list}<section class="panel stack"><h2>Temanmu</h2>
    {#if by('friends').length}<ul>{#each by('friends') as f (f.id)}{@render person(f)}{/each}</ul>{:else}<p class="muted">Belum ada. Cari username temanmu di atas, atau buka profilnya dari scoreboard.</p>{/if}</section>{/if}
  {#if hints.length}<section class="panel stack"><h2>Mungkin kamu kenal</h2><ul>{#each hints as f (f.id)}{@render person(f)}{/each}</ul></section>{/if}
  {#if by('outgoing').length}<section class="panel stack"><h2>Menunggu jawaban</h2><ul>{#each by('outgoing') as f (f.id)}{@render person(f)}{/each}</ul></section>{/if}
</div>

<style>
  ul { list-style: none; margin: 0; padding: 0; } li { display: flex; flex-wrap: wrap; align-items: center; gap: .9rem; padding: .75rem 0; } li + li { border-top: 1px solid var(--hair); }
  .g { flex: 1; min-width: 8rem; font-weight: 700; overflow-wrap: anywhere; } small { display: block; color: var(--muted); font-weight: 450; } .p { font-size: 1.35rem; font-weight: 800; } .new { background: var(--warn-bg); }
</style>
