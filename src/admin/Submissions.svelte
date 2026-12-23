<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { ask, app, attempt } from '../lib/state.svelte.js'
  import { rpc, sb } from '../lib/supabase.js'
  import { when, num } from '../lib/format.js'
  import Pager from './Pager.svelte'
  let search = $state(''), filter = $state(''), page = $state(0), data = $state(null), error = $state(''), seq = 0
  async function load() {
    const n = ++seq
    try { const d = await rpc('admin_submissions', { p_search: search, p_correct: filter === '' ? null : filter === '1', p_limit: 50, p_offset: page * 50 }); if (n === seq) data = d } catch (e) { error = e.message }
  }
  $effect(() => { search; filter; page; const t = setTimeout(load, 200); return () => clearTimeout(t) })
  let slop = $state({})
  const loadSlop = async () => { const { data: d } = await sb.from('slop').select('user_id'); slop = Object.fromEntries((d ?? []).map((x) => [x.user_id, true])) }
  loadSlop()
  const brand = async (s) => (await ask(`Cap ${s.username} sebagai AI slopper? Namanya langsung tampil di Wall of Shame. Solve-nya tidak ikut dicabut.`)) && attempt(async () => { await rpc('admin_mark_slop', { p_user: s.user_id }); await loadSlop() }, 'Masuk Wall of Shame.')
  const revoke = async (s) => (await ask(`Cabut solve "${s.title}" dari ${s.team ?? s.username}? Poinnya hilang dan soal bisa dikerjakan lagi.`)) && attempt(async () => { await rpc('admin_revoke_solve', { p_challenge: s.challenge_id, p_account: s.account_id }); await load() }, 'Solve dicabut.')
</script>

<div class="row between"><h1>Submission</h1><button class="btn small" onclick={load}>Segarkan</button></div>
<div class="row"><input type="search" placeholder="Cari soal, peserta, tim, atau flag" aria-label="Cari submission" bind:value={search} oninput={() => (page = 0)} style="flex: 1 1 14rem; width: auto; max-width: 24rem" />
  <select bind:value={filter} onchange={() => (page = 0)} aria-label="Hasil" style="width: auto"><option value="">Semua hasil</option><option value="1">Benar</option><option value="0">Salah</option></select></div>
{#if error}<p class="note bad">{error}</p>{:else if !data}<Skeleton rows={8} />{:else}
  <p class="muted">{num(data.total)} submission</p>
  <div class="table"><table><thead><tr><th>Waktu</th><th>{app.config.team_mode ? 'Peserta, tim' : 'Peserta'}</th><th>Soal</th><th>Jawaban</th><th>Hasil</th><th></th></tr></thead><tbody>
    {#each data.rows as s (s.id)}<tr><td class="muted" style="white-space: nowrap">{when(s.created_at)}</td><td>{s.username ?? '(dihapus)'}{s.team ? `, ${s.team}` : ''}{#if slop[s.user_id]}{' '}<span class="tag warn">AI slopper</span>{/if}</td><td>{s.title}</td><td class="mono" style="overflow-wrap: anywhere; min-width: 12rem">{s.provided}</td>
      <td><span class="tag {s.correct ? 'good' : 'bad'}">{s.correct ? 'Benar' : 'Salah'}</span></td><td class="n">{#if s.player && s.user_id && !slop[s.user_id]}<button class="btn small" onclick={() => brand(s)}>Cap AI slopper</button> {/if}{#if s.counted}<button class="btn small danger" onclick={() => revoke(s)}>Cabut solve</button>{:else if s.correct}<span class="muted">Dicabut</span>{/if}</td></tr>
    {:else}<tr><td colspan="6" class="empty">Tidak ada submission.</td></tr>{/each}</tbody></table></div>
  <Pager bind:page total={data.total} size={50} />
{/if}
