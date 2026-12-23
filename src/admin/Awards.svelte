<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { ask, app, attempt } from '../lib/state.svelte.js'
  import { q, rpc, sb } from '../lib/supabase.js'
  import { when } from '../lib/format.js'
  let data = $state(null), error = $state(''), name = $state(''), points = $state(50), reason = $state('')
  const load = async () => { try { data = await rpc('admin_awards') } catch (e) { error = e.message } }
  load()
  async function add(e) {
    e.preventDefault()
    await attempt(async () => {
      const a = data.accounts.find((x) => x.name.toLowerCase() === name.trim().toLowerCase())
      if (!a) throw new Error('Akun tidak ditemukan.')
      await q(sb.from('awards').insert({ account_id: a.id, points, reason }))
      name = ''; reason = ''; await load()
    }, 'Poin dicatat.')
  }
  const del = async (w) => (await ask('Hapus penyesuaian poin ini?')) && attempt(async () => { await q(sb.from('awards').delete().eq('id', w.id)); await load() })
</script>

<h1>Poin manual</h1>
<p class="muted">Beri bonus, misalnya untuk write-up terbaik, atau penalti dengan angka negatif.</p>
{#if error}<p class="note bad">{error}</p>{:else if data}
  <form class="panel grid2" onsubmit={add} style="align-items: end">
    <label class="field">{app.config.team_mode ? 'Tim' : 'Peserta'} <input bind:value={name} list="acc" required autocomplete="off" /><datalist id="acc">{#each data.accounts as a}<option value={a.name}></option>{/each}</datalist></label>
    <label class="field">Poin <input type="number" bind:value={points} required /></label><label class="field">Alasan <input bind:value={reason} /></label>
    <button class="btn primary">Catat poin</button></form>
  {#if data.rows.length}<div class="table"><table><thead><tr><th>Akun</th><th>Alasan</th><th class="n">Waktu</th><th class="n">Poin</th><th></th></tr></thead><tbody>
    {#each data.rows as w (w.id)}<tr><td><b>{w.name}</b></td><td>{w.reason || '–'}</td><td class="n muted">{when(w.created_at)}</td><td class="n"><b>{w.points > 0 ? '+' : ''}{w.points}</b></td><td class="n"><button class="btn small danger" onclick={() => del(w)}>Hapus</button></td></tr>{/each}</tbody></table></div>
  {:else}<p class="empty">Belum ada penyesuaian poin.</p>{/if}
{:else}<Skeleton />{/if}
