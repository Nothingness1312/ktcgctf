<script>
  import { ask, attempt } from '../lib/state.svelte.js'
  import { q, sb } from '../lib/supabase.js'
  import { md, when } from '../lib/format.js'
  let list = $state(null), title = $state(''), body = $state(''), error = $state('')
  const load = async () => { try { list = await q(sb.from('announcements').select('*').order('id', { ascending: false })) } catch (e) { error = e.message } }
  load()
  const send = (e) => { e.preventDefault(); attempt(async () => { await q(sb.from('announcements').insert({ title, body })); title = ''; body = ''; await load() }) }
  const del = async (a) => (await ask(`Hapus pengumuman "${a.title}"?`)) && attempt(async () => { await q(sb.from('announcements').delete().eq('id', a.id)); await load() })
</script>

<h1>Pengumuman</h1>
<form class="panel stack" onsubmit={send}>
  <label class="field">Judul <input bind:value={title} required maxlength="120" /></label>
  <label class="field">Isi (Markdown) <textarea bind:value={body}></textarea></label>
  <div class="row"><button class="btn primary">Kirim pengumuman</button><span class="help">Langsung muncul di layar semua yang sedang membuka situs.</span></div>
</form>
{#if error}<p class="note bad">{error}</p>{/if}
{#each list ?? [] as a (a.id)}<article class="panel stack" style="gap: .4rem"><div class="row between"><h3>{a.title}</h3><button class="btn small danger" onclick={() => del(a)}>Hapus</button></div><small class="muted">{when(a.created_at)}</small><div class="prose">{@html md(a.body)}</div></article>{/each}
