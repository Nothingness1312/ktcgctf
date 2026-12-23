<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app, isAdmin } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  import { num, when, whenFull } from '../lib/format.js'
  import Avatar from '../ui/Avatar.svelte'
  import CatIcon from '../ui/CatIcon.svelte'
  import CategoryProgress from '../ui/CategoryProgress.svelte'
  import FriendButton from '../ui/FriendButton.svelte'

  let { name } = $props()
  let u = $state(undefined), error = $state('')
  const load = async () => { try { u = await rpc('get_profile', { p_username: name }) } catch (e) { error = e.message } }
  load()
  const cats = $derived([...new Set((u?.solves ?? []).map((s) => s.category))].sort().map((k) => ({ name: k, done: u.solves.filter((s) => s.category === k).length })))
</script>

{#if error}<p class="note bad">{error}</p>
{:else if u === undefined}<Skeleton kind="profile" />
{:else if !u}<div class="empty stack"><h1>404 Not Found</h1><p>Tidak ada peserta bernama {name}.</p></div>
{:else}<div class="stack" style="gap: 1.5rem">
  <section class="panel head"><Avatar name={u.username} url={u.avatar} size={116} />
    <div class="g"><h1>{u.username}</h1>
      <p class="muted">{#if u.role === 'admin'}<span class="tag warn">Admin</span> {/if}{#if u.team}Tim <a href="/team/{u.team.id}">{u.team.name}</a>. {/if}Bergabung {whenFull(u.created_at).split(' pukul')[0]}, {num(u.friends)} teman</p>
      {#if u.bio}<p class="bio">{u.bio}</p>{/if}
      {#if /^https?:\/\//i.test(u.website)}<p><a href={u.website} target="_blank" rel="noopener noreferrer nofollow">{u.website}</a></p>{/if}</div>
    {#if u.status === 'self'}<a class="btn" href="/profile">Ubah profil</a>{:else}<FriendButton user={u} onchange={load} small={false} />{/if}</section>
  {#if !u.show}<p class="note">Skor dan solve sedang disembunyikan panitia.</p>{:else}
    <dl class="stats">{#if u.score != null}<div class="stat"><dt>Peringkat</dt><dd>{u.rank ? '#' + u.rank : '–'}</dd></div><div class="stat"><dt>Poin</dt><dd>{num(u.score)}</dd></div>{/if}
      <div class="stat"><dt>Solve</dt><dd>{u.solves.length}</dd></div><div class="stat"><dt>First blood</dt><dd>{u.solves.filter((s) => s.blood).length}</dd></div></dl>
    {#if app.config.frozen && !isAdmin()}<p class="note">Scoreboard sedang dibekukan, jadi data ini mungkin bukan yang terbaru.</p>{/if}
    {#if cats.length}<section class="panel stack"><h2>Solve per jenis celah</h2><CategoryProgress items={cats} /></section>
      <div class="table"><table><thead><tr><th>Soal</th><th class="n">Waktu</th><th class="n">Poin</th></tr></thead><tbody>{#each u.solves as s}<tr><td><span class="t"><CatIcon name={s.category} size={28} /><b>{s.title}</b>{#if s.blood}<span class="tag bad">First blood</span>{/if}</span></td><td class="n muted">{when(s.at)}</td><td class="n"><b>{num(s.points)}</b></td></tr>{/each}</tbody></table></div>
    {:else}<p class="empty">{u.status === 'self' ? 'Kamu belum menyelesaikan soal apa pun.' : `${u.username} belum menyelesaikan soal apa pun.`}</p>{/if}{/if}
</div>{/if}

<style>
  .head { display: flex; flex-wrap: wrap; align-items: center; gap: 1.6rem; box-shadow: 8px 8px 0 var(--ink); margin-bottom: .5rem; } .g { flex: 1 1 16rem; min-width: 0; display: grid; gap: .45rem; } .bio { max-width: 60ch; white-space: pre-line; overflow-wrap: anywhere; }
  .t { display: flex; flex-wrap: wrap; align-items: center; gap: .8rem; }
</style>
