<script>
  import { app, ask, toast, attempt } from '../lib/state.svelte.js'
  import { q, rpc, sb } from '../lib/supabase.js'
  import { calcValue, md, size, DIFF } from '../lib/format.js'
  import { CLASSES } from '../lib/brand.js'
  import { toLocal, fromLocal } from './time.js'

  let { initial, all, cats, saved, onclose } = $props()
  // svelte-ignore state_referenced_locally
  let c = $state({ ...initial, flags: initial.flags.filter((f) => f.kind !== 'decoy'), hints: initial.hints.toSorted((a, b) => a.position - b.position) })
  // svelte-ignore state_referenced_locally
  let decoys = $state(initial.flags.filter((f) => f.kind === 'decoy'))
  // svelte-ignore state_referenced_locally
  let release = $state(toLocal(initial.release_at))
  let el, busy = $state(false), uploading = $state(false), preview = $state(false), error = $state('')
  // svelte-ignore state_referenced_locally
  const before = JSON.stringify([c, release, decoys])
  // svelte-ignore state_referenced_locally
  const originalPaths = initial.files.map((f) => f.path)
  let done = false
  $effect(() => { el.showModal() })

  const fake = () => {
    const r = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => x.toString(16).padStart(2, '0')).join(''), f = app.config.flag_format
    return f.includes('...') ? f.replace('...', r) : `ktcg{${r}}`
  }
  const samples = $derived([1, 5, 10, 20, 30, 50, 100].map((s) => [s, calcValue(c, s)]))
  const others = $derived((all ?? []).filter((x) => x.id !== c.id))
  const bucket = () => sb.storage.from('challenge-files')

  async function upload(e) {
    const files = [...e.target.files]
    e.target.value = ''
    uploading = true
    await attempt(async () => {
      for (const f of files) {
        const path = `${c.id}/${crypto.randomUUID()}/${f.name.replace(/[^\w.-]+/g, '_')}`
        await q(bucket().upload(path, f))
        c.files.push({ name: f.name, path, size: f.size })
      }
    })
    uploading = false
  }
  async function save(e) {
    e.preventDefault()
    busy = true; error = ''
    try {
      if (c.scoring === 'dynamic' && c.minimum > c.initial) throw new Error('Nilai minimum tidak boleh lebih besar dari nilai awal.')
      const norm = (f) => f.value.trim().toLowerCase()
      if (decoys.some((d) => norm(d) && c.flags.some((f) => norm(f) === norm(d)))) throw new Error('Flag palsu tidak boleh sama dengan flag asli.')
      const { isNew, ...body } = $state.snapshot(c)
      await rpc('admin_save_challenge', { p: { ...body, flags: [...body.flags, ...$state.snapshot(decoys)], release_at: fromLocal(release) } })
      done = true
      const gone = originalPaths.filter((p) => !c.files.some((f) => f.path === p))
      if (gone.length) await bucket().remove(gone)
      toast('Soal tersimpan.', 'good')
      await saved()
    } catch (x) { error = x.message }
    busy = false
  }
  async function close() {
    if (JSON.stringify([c, release, decoys]) !== before && !(await ask('Buang perubahan yang belum disimpan?'))) return
    el.close()
  }
  function closed() {
    // File yang terunggah tapi batal disimpan jangan jadi sampah.
    const orphan = c.files.map((f) => f.path).filter((p) => !originalPaths.includes(p))
    if (!done && orphan.length) bucket().remove(orphan)
    onclose()
  }
</script>

<dialog bind:this={el} onclose={closed} oncancel={(e) => { if (e.target === el) { e.preventDefault(); close() } }} aria-labelledby="et">
  <form class="stack" onsubmit={save}>
    <div class="row between"><h2 id="et">{c.isNew ? 'Soal baru' : 'Ubah soal'}</h2><button type="button" class="x" aria-label="Tutup" onclick={close}>×</button></div>
    <label class="field">Judul <input bind:value={c.title} required maxlength="100" /></label>
    <div class="grid2">
      <label class="field">Kategori <input bind:value={c.category} required maxlength="40" list="cats" />
        <datalist id="cats">{#each new Set([...cats, ...CLASSES.map((k) => k[0])]) as k}<option value={k}></option>{/each}</datalist></label>
      <label class="field">Kesulitan <select bind:value={c.difficulty}>{#each Object.entries(DIFF) as [k, v]}<option value={k}>{v}</option>{/each}</select></label>
      <label class="field">Pembuat <input bind:value={c.author} /></label>
    </div>
    <div class="field"><div class="row between"><label for="desc">Deskripsi (Markdown)</label><button type="button" class="btn small" onclick={() => (preview = !preview)}>{preview ? 'Tulis' : 'Pratinjau'}</button></div>
      {#if preview}<div class="prose note" style="font-weight: 400">{@html md(c.description)}</div>{:else}<textarea id="desc" class="mono" rows="7" bind:value={c.description}></textarea>{/if}</div>
    <label class="field">Info koneksi <input class="mono" bind:value={c.connection_info} placeholder="https://target.example.com" /></label>

    <fieldset><legend>Flag</legend>
      {#each c.flags as f, i}<div class="line">
        <select bind:value={f.kind} aria-label="Jenis flag" style="width: 7rem"><option value="exact">Persis</option><option value="regex">Regex</option></select>
        <input class="mono" bind:value={f.value} aria-label="Flag" maxlength="500" placeholder={'ktcg{...}'} />
        <label class="check"><input type="checkbox" bind:checked={f.ignore_case} /> Abaikan kapital</label>
        <button type="button" class="x" aria-label="Hapus flag" onclick={() => c.flags.splice(i, 1)}>×</button></div>{/each}
      <div><button type="button" class="btn small" onclick={() => c.flags.push({ kind: 'exact', value: '', ignore_case: false })}>Tambah flag</button></div>
    </fieldset>

    <fieldset><legend>Flag palsu (jebakan)</legend>
      <p class="help">Siapa pun yang mengirim flag ini otomatis masuk Wall of Shame. Taruh di tempat yang gampang ditemukan AI atau scanner, misalnya komentar HTML atau robots.txt di target.</p>
      {#each decoys as f, i}<div class="line"><input class="mono" bind:value={f.value} aria-label="Flag palsu {i + 1}" maxlength="500" placeholder={'ktcg{...}'} />
        <button type="button" class="x" aria-label="Hapus flag palsu {i + 1}" onclick={() => decoys.splice(i, 1)}>×</button></div>{/each}
      <div><button type="button" class="btn small" onclick={() => decoys.push({ kind: 'decoy', value: fake(), ignore_case: false })}>Tambah flag palsu</button></div>
    </fieldset>

    <fieldset><legend>Scoring</legend>
      <div class="row"><label class="check"><input type="radio" value="static" bind:group={c.scoring} /> Statis</label><label class="check"><input type="radio" value="dynamic" bind:group={c.scoring} /> Dinamis</label></div>
      <div class="grid2">
        <label class="field">{c.scoring === 'static' ? 'Nilai' : 'Nilai awal'} <input type="number" min="0" bind:value={c.initial} required /></label>
        {#if c.scoring === 'dynamic'}
          <label class="field">Nilai minimum <input type="number" min="0" bind:value={c.minimum} required /></label>
          <label class="field">Kurva <select bind:value={c.decay_fn}><option value="quadratic">Parabola (seperti CTFd)</option><option value="linear">Linear</option></select></label>
          <label class="field">Decay <input type="number" min="1" bind:value={c.decay} required /><small>{c.decay_fn === 'linear' ? 'Poin yang turun tiap solve.' : 'Jumlah solve sampai nilai minimum.'}</small></label>
        {/if}
        <label class="field">Bonus first blood <input type="number" min="0" bind:value={c.first_blood_bonus} required /></label>
      </div>
      {#if c.scoring === 'dynamic'}<div class="table"><table><tbody><tr><th>Solve</th>{#each samples as [s]}<td class="n">{s}</td>{/each}</tr><tr><th>Nilai</th>{#each samples as [, v]}<td class="n"><b>{v}</b></td>{/each}</tr></tbody></table></div>{/if}
    </fieldset>

    <fieldset><legend>Hint</legend>
      {#each c.hints as h, i}<div class="line"><textarea rows="2" bind:value={h.content} aria-label="Isi hint {i + 1}" style="min-height: 2.6rem"></textarea>
        <label class="field" style="width: 6rem">Biaya <input type="number" min="0" bind:value={h.cost} required /></label>
        <button type="button" class="x" aria-label="Hapus hint" onclick={() => c.hints.splice(i, 1)}>×</button></div>{/each}
      <div><button type="button" class="btn small" onclick={() => c.hints.push({ content: '', cost: 0 })}>Tambah hint</button></div>
    </fieldset>

    <fieldset><legend>File</legend>
      {#each c.files as f, i}<div class="row between"><span>{f.name} <span class="muted">{size(f.size)}</span></span><button type="button" class="x" aria-label="Hapus {f.name}" onclick={() => c.files.splice(i, 1)}>×</button></div>{/each}
      <input type="file" multiple onchange={upload} disabled={uploading} aria-label="Unggah file" />{#if uploading}<p class="help">Mengunggah…</p>{/if}
    </fieldset>

    <fieldset><legend>Akses</legend>
      <div class="grid2">
        <label class="field">Status <select bind:value={c.state}><option value="hidden">Tersembunyi</option><option value="visible">Tampil</option></select></label>
        <label class="field">Rilis otomatis <input type="datetime-local" bind:value={release} /><small>Kosongkan untuk langsung. Status harus Tampil.</small></label>
        <label class="field">Batas percobaan <input type="number" min="0" bind:value={c.max_attempts} required /><small>0 berarti tanpa batas.</small></label>
        <label class="field">Urutan <input type="number" bind:value={c.position} required /></label>
      </div>
      {#if others.length}<details open={c.requires.length > 0}><summary>Prasyarat ({c.requires.length})</summary><div class="req">{#each others as o (o.id)}<label class="check"><input type="checkbox" value={o.id} bind:group={c.requires} /> {o.title}</label>{/each}</div></details>{/if}
    </fieldset>
    {#if error}<p class="note bad" role="alert">{error}</p>{/if}
    <div class="row" style="justify-content: end"><button type="button" class="btn" onclick={close}>Batal</button><button class="btn primary" disabled={busy || uploading}>{busy ? 'Menyimpan…' : 'Simpan soal'}</button></div>
  </form>
</dialog>

<style>
  dialog { width: min(52rem, calc(100vw - 1.5rem)); } form { padding: 1.4rem; }
  fieldset { border: 0; border-top: var(--b); margin: 0; padding: .9rem 0 0; display: grid; gap: .8rem; min-width: 0; }
  legend { font-weight: 750; font-stretch: 115%; padding-right: .8rem; }
  .line { display: flex; gap: .6rem; align-items: center; } .line > input, .line > textarea { flex: 1; min-width: 0; } .line > select { flex: none; } .line .check { white-space: nowrap; }
  .req { display: grid; gap: .4rem; margin-top: .6rem; max-height: 12rem; overflow-y: auto; } summary { cursor: pointer; font-weight: 600; }
  @media (max-width: 600px) { .line { flex-wrap: wrap; } .line > input, .line > textarea { flex-basis: 100%; order: -1; } }
</style>
