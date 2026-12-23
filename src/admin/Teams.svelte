<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { ask, app, attempt } from '../lib/state.svelte.js'
  import { q, sb } from '../lib/supabase.js'
  import { when } from '../lib/format.js'
  let list = $state(null), error = $state(''), search = $state('')
  const shown = $derived((list ?? []).filter((t) => t.name.toLowerCase().includes(search.toLowerCase())))
  const load = async () => { try { list = await q(sb.from('teams').select('*, members:profiles!profiles_team_id_fkey(id, username)').order('created_at', { ascending: false })) } catch (e) { error = e.message } }
  load()
  const set = async (t, v, warn) => (!warn || (await ask(warn))) && attempt(async () => { await q(sb.from('teams').update(v).eq('id', t.id)); await load() }, 'Tersimpan.')
  const del = async (t) => (await ask(`Hapus tim ${t.name} beserta semua poinnya? Akun anggotanya tetap ada.`)) && attempt(async () => { await q(sb.from('teams').delete().eq('id', t.id)); await load() }, 'Tim dihapus.')
</script>

<h1>Tim</h1>
{#if !app.config.team_mode}<p class="note">Mode tim sedang mati. Nyalakan di <a href="/admin/settings">Pengaturan</a>.</p>{/if}
{#if error}<p class="note bad">{error}</p>{:else if !list}<Skeleton />{:else if !list.length}<p class="empty">Belum ada tim.</p>{:else}
  <input type="search" placeholder="Cari tim" aria-label="Cari tim" bind:value={search} style="max-width: 22rem" />
  <div class="table"><table><thead><tr><th>Tim</th><th>Anggota</th><th class="n">Dibuat</th><th></th></tr></thead><tbody>
    {#each shown as t (t.id)}<tr><td><b>{t.name}</b> {#if t.banned}<span class="tag bad">Diblokir</span>{/if} {#if t.hidden}<span class="tag">Disembunyikan</span>{/if}</td>
      <td>{t.members.map((m) => m.username + (m.id === t.captain_id ? ' (kapten)' : '')).join(', ') || '–'}</td><td class="n muted">{when(t.created_at)}</td>
      <td><div class="row" style="justify-content: end"><button class="btn small" onclick={() => set(t, { hidden: !t.hidden })}>{t.hidden ? 'Tampilkan' : 'Sembunyikan'}</button>
        <button class="btn small" onclick={() => set(t, { banned: !t.banned }, t.banned ? '' : `Blokir tim ${t.name}?`)}>{t.banned ? 'Buka blokir' : 'Blokir'}</button><button class="btn small danger" onclick={() => del(t)}>Hapus</button></div></td></tr>{/each}</tbody></table></div>
{/if}
