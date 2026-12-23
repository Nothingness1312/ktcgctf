<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { ask, attempt, loadConfig, toast } from '../lib/state.svelte.js'
  import { q, rpc, sb } from '../lib/supabase.js'
  import { DIFF, download } from '../lib/format.js'
  import Editor from './ChallengeEditor.svelte'

  let list = $state(null), error = $state(''), editing = $state(null), search = $state('')
  const shown = $derived((list ?? []).filter((c) => (c.title + ' ' + c.category).toLowerCase().includes(search.toLowerCase())))
  const cats = $derived([...new Set((list ?? []).map((c) => c.category))])
  async function load() {
    try { list = await q(sb.from('challenges').select('*, flags(*), hints(*)').order('category').order('position').order('title')) } catch (e) { error = e.message }
  }
  load()
  const done = async () => { editing = null; await load(); loadConfig().catch(() => {}) }
  const blank = () => ({
    id: crypto.randomUUID(), isNew: true, title: '', category: cats[0] ?? 'SQL Injection', description: '', author: '', difficulty: 'medium', connection_info: '',
    scoring: 'dynamic', initial: 500, minimum: 100, decay: 30, decay_fn: 'quadratic', first_blood_bonus: 0, max_attempts: 0,
    requires: [], files: [], state: 'hidden', release_at: null, position: 0, flags: [{ kind: 'exact', value: '', ignore_case: false }], hints: [],
  })
  const toggle = (c) => attempt(async () => {
    await q(sb.from('challenges').update({ state: c.state === 'visible' ? 'hidden' : 'visible' }).eq('id', c.id)); await done()
  })
  const remove = async (c) => (await ask(`Hapus "${c.title}" beserta semua solve dan submission-nya? Ini tidak bisa dibatalkan.`)) && attempt(async () => {
    const gone = await q(sb.from('challenges').delete().eq('id', c.id).select('id'))
    if (!gone.length) throw new Error('Soal tidak terhapus. Muat ulang halaman dan pastikan akunmu masih admin.')
    if (c.files.length) await q(sb.storage.from('challenge-files').remove(c.files.map((f) => f.path)))
    await done()
  }, 'Soal dihapus.')

  // Ekspor membawa id soal (agar prasyarat tetap nyambung) tetapi tidak membawa isi file.
  function exportAll() {
    const clean = list.map(({ created_at, files, flags, hints, ...c }) => ({
      ...c, flags: flags.map(({ kind, value, ignore_case }) => ({ kind, value, ignore_case })),
      hints: hints.toSorted((a, b) => a.position - b.position).map(({ content, cost }) => ({ content, cost })),
    }))
    download('soal-ctf.json', JSON.stringify(clean, null, 2), 'application/json')
    if (list.some((c) => c.files.length)) toast('File lampiran tidak ikut diekspor.')
  }
  async function importAll(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    let n = 0
    await attempt(async () => {
      let data
      try { data = JSON.parse(await file.text()) } catch { throw new Error('File bukan JSON yang valid.') }
      if (!Array.isArray(data)) throw new Error('Isi file harus berupa daftar soal.')
      const dup = data.filter((c) => list.some((x) => x.id === c.id))
      if (dup.length && !(await ask(`${dup.length} soal sudah ada dan akan ditimpa. Lanjutkan?`, 'Timpa'))) return
      for (const c of data) {
        const old = list.find((x) => x.id === c.id)
        try { await rpc('admin_save_challenge', { p: { ...c, files: old?.files ?? [] } }); n++ } catch (x) { throw new Error(`"${c.title}": ${x.message} (${n} soal sebelumnya berhasil)`) }
      }
      toast(`${n} soal diimpor.`, 'good')
    })
    await done()
  }
</script>

<div class="row between"><h1>Soal</h1>
  <div class="row"><label class="btn">Impor JSON<input type="file" accept="application/json,.json" onchange={importAll} hidden /></label>
    <button class="btn" disabled={!list?.length} onclick={exportAll}>Ekspor JSON</button>
    <button class="btn primary" onclick={() => (editing = blank())}>Tambah soal</button></div></div>
{#if error}<p class="note bad">{error}</p>{:else if !list}<Skeleton rows={8} />
{:else if !list.length}<p class="empty">Belum ada soal. Tambah satu, atau impor dari JSON.</p>
{:else}
  <input type="search" placeholder="Cari soal atau kategori" aria-label="Cari soal" bind:value={search} style="max-width: 22rem" />
  <div class="table"><table><thead><tr><th>Soal</th><th>Kesulitan</th><th>Scoring</th><th>Status</th><th></th></tr></thead>
    <tbody>{#each shown as c (c.id)}<tr>
      <td><b>{c.title}</b> <span class="muted">{c.category}</span>{#if !c.flags.some((f) => f.kind !== 'decoy')} <span class="tag bad">Tanpa flag</span>{/if}{#if c.flags.some((f) => f.kind === 'decoy')} <span class="tag warn">Ada jebakan</span>{/if}</td>
      <td>{DIFF[c.difficulty]}</td>
      <td>{c.scoring === 'static' ? `Statis ${c.initial}` : `Dinamis ${c.initial}–${c.minimum}`}</td>
      <td><button class="btn small" title="Klik untuk mengubah" onclick={() => toggle(c)}>{c.state === 'visible' ? 'Tampil' : 'Tersembunyi'}</button></td>
      <td><div class="row" style="flex-wrap: nowrap; justify-content: end"><button class="btn small" onclick={() => (editing = $state.snapshot(c))}>Ubah</button><button class="btn small danger" onclick={() => remove(c)}>Hapus</button></div></td>
    </tr>{/each}</tbody></table></div>
{/if}
{#if editing}{#key editing.id}<Editor initial={editing} all={list} {cats} saved={done} onclose={() => (editing = null)} />{/key}{/if}
