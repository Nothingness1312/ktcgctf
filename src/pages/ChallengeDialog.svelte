<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { app, accountHref, toast, attempt, loadMe, phase, isAdmin } from '../lib/state.svelte.js'
  import { rpc, q, sb } from '../lib/supabase.js'
  import { md, when, size, DIFF } from '../lib/format.js'

  import { cat, slug, DISCORD, reportTemplate } from '../lib/brand.js'
  import Avatar from '../ui/Avatar.svelte'
  import Icon from '../ui/Icon.svelte'

  let { c, needTeam, reload, onclose } = $props()
  let el, flag = $state(''), busy = $state(false), result = $state(null), solvers = $state(null)
  let tab = $state('soal'), copied = $state(false)
  let confirmHint = $state(null)
  let note = $state('')
  $effect(() => { el.showModal() })
  // Jebakan AI slop: tidak terlihat dan dilewati pembaca layar, tapi ikut tersalin bersama isi soal.
  if (!c.locked && !c.solved) rpc('challenge_note', { p_challenge: c.id }).then((d) => (note = d ?? '')).catch(() => {})

  const MSG = {
    correct: ['good', '200 OK. Benar! Poin masuk ke skormu.'],
    already_solved: ['good', app.config.team_mode ? 'Timmu sudah menyelesaikan soal ini.' : 'Kamu sudah menyelesaikan soal ini.'],
    rate_limited: ['warn', '429 Too Many Requests. Terlalu banyak flag salah. Tunggu semenit, lalu coba lagi.'],
    slop: ['bad', '418 AI Slopper. Itu flag palsu. Namamu sekarang ada di Wall of Shame.'],
    no_attempts: ['bad', '403 Forbidden. Kesempatan menjawab soal ini sudah habis.'],
    admin_correct: ['good', '200 OK. Flag cocok. Ini hanya tes admin, tidak dicatat.'],
    admin_decoy: ['warn', 'Ini flag palsu. Peserta yang mengirimnya masuk Wall of Shame. Hanya tes admin, tidak dicatat.'],
    admin_incorrect: ['bad', 'Flag tidak cocok. Ini hanya tes admin, tidak dicatat.'],
  }
  async function submit(e) {
    e.preventDefault()
    busy = true; result = null
    try {
      const r = await rpc('submit_flag', { p_challenge: c.id, p_flag: flag })
      result = MSG[r.status] ?? ['bad', '401 Unauthorized. Flag salah.' + (r.left != null ? ` Sisa kesempatan: ${r.left}.` : '')]
      if (r.status === 'correct') flag = ''
      if (!isAdmin()) await Promise.all([reload(), loadMe()])
    } catch (e) { result = ['bad', e.message] }
    busy = false
  }
  async function hint(h) {
    if (h.cost && confirmHint !== h.id) { confirmHint = h.id; return }
    await attempt(async () => { await rpc('unlock_hint', { p_hint: h.id }); await Promise.all([reload(), loadMe()]) })
    confirmHint = null
  }
  const file = (f) => attempt(async () => {
    const d = await q(sb.storage.from('challenge-files').createSignedUrl(f.path, 60, { download: f.name }))
    location.assign(d.signedUrl)
  })
  const copy = () => attempt(() => navigator.clipboard.writeText(c.connection_info), 'Tersalin.')
  const template = () => attempt(() => navigator.clipboard.writeText(reportTemplate(c, app.me.username)).then(() => { copied = true; setTimeout(() => (copied = false), 2500) }))
  async function showSolvers() {
    tab = 'solver'; solvers = null
    try { solvers = await rpc('challenge_solvers', { p_challenge: c.id }) } catch (x) { solvers = []; toast(x.message, 'error') }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={el} {onclose} onclick={(e) => e.target === el && el.close()} aria-labelledby="ct">
  <div class="tb mono" style="background: {cat(c.category).color}"><span>/{slug(cat(c.category).code)}/{slug(c.title)}</span><button class="x" aria-label="Tutup" onclick={() => el.close()}>×</button></div>
  <div class="in stack">
    <div><h2 id="ct" class={{ done: c.solved }}>{c.title}</h2><p class="muted">{c.category}{#if c.author}, oleh {c.author}{/if}</p></div>
    <dl><div><dt>Poin</dt><dd>{c.value}</dd></div><div><dt>Tingkat</dt><dd class="d-{c.difficulty}">{DIFF[c.difficulty]}</dd></div><div><dt>Solve</dt><dd>{c.solves}</dd></div>{#if c.first_blood_bonus}<div><dt>First blood</dt><dd>+{c.first_blood_bonus}</dd></div>{/if}</dl>
    {#if !c.locked && (app.config.scoreboard !== 'hidden' || isAdmin())}<div class="tabs"><button aria-pressed={tab === 'soal'} onclick={() => (tab = 'soal')}>Challenge</button><button aria-pressed={tab === 'solver'} onclick={showSolvers}>Solver</button></div>{/if}

    {#if c.locked}
      <p class="note">Soal ini terkunci. {c.requires.length ? `Selesaikan dulu: ${c.requires.join(', ')}.` : 'Prasyaratnya belum dibuka.'}</p>
    {:else if tab === 'solver'}
      {#if !solvers}<Skeleton rows={3} />{:else if !solvers.length}<p class="empty">Belum ada yang menyelesaikan. Rebut first blood-nya.</p>
      {:else}<ol>{#each solvers as s, i}<li><b class="muted">{i + 1}</b><Avatar name={s.name} url={s.avatar} size={28} /><a href={accountHref(s)}>{s.name}</a>{#if i === 0}<span class="tag bad">First blood</span>{/if}<span class="muted t">{when(s.at)}</span></li>{/each}</ol>{/if}
    {:else}
      <div class="prose">{@html md(c.description)}</div>
      {#if note}<p class="nt" aria-hidden="true">{note}</p>{/if}
      {#if c.connection_info}
        <div class="conn">
          {#if /^https?:\/\/\S+$/.test(c.connection_info)}<a class="mono" href={c.connection_info} target="_blank" rel="noopener noreferrer">{c.connection_info}</a>
          {:else}<code class="mono">{c.connection_info}</code>{/if}
          <button class="btn small" onclick={copy}>Salin</button>
        </div>
      {/if}
      {#if c.files.length}<div class="row">{#each c.files as f}<button class="btn small" onclick={() => file(f)}><Icon name="file" size={16} />Unduh {f.name} <span class="muted">{size(f.size)}</span></button>{/each}</div>{/if}

      {#each c.hints as h, i (h.id)}
        <div class="hint">
          {#if h.content !== null}<b>Hint {i + 1}</b><div class="prose">{@html md(h.content)}</div>
          {:else}<div class="row between"><b>Hint {i + 1}</b>
            <button class="btn small" disabled={phase() !== 'open' || needTeam} onclick={() => hint(h)}>
              {confirmHint === h.id ? `Yakin? Skor berkurang ${h.cost}` : h.cost ? `Buka, ${h.cost} poin` : 'Buka gratis'}</button></div>{/if}
        </div>
      {/each}

      {#if c.solved && !result}<p class="note good">Selesai pada {when(c.solved_at)}.</p>{/if}
      {#if !c.solved}
        <section class="note warn stack get"><h3>Cara mendapatkan flag</h3>
          <p>Celah di soal ini nyata, seperti bug bounty. Sudah ketemu? Buka tiket di Discord dan jelaskan kerentanannya apa. Kalau valid, panitia memberimu flag untuk dimasukkan di bawah. Submit flag tanpa buka tiket berarti masuk Wall of Shame.</p>
          <div class="row">{#if DISCORD}<a class="btn small primary" href={DISCORD} target="_blank" rel="noopener noreferrer">Buka Discord</a>{/if}<button class="btn small" onclick={template}>{copied ? 'Tersalin, tempel di tiketmu' : 'Salin template laporan'}</button></div></section>
        <form class="row submit" onsubmit={submit}>
          <input class="mono" bind:value={flag} placeholder="Flag dari panitia, {app.config.flag_format}" aria-label="Flag" required maxlength="500" autocomplete="off" autocapitalize="off" spellcheck="false" />
          <button class="btn primary" disabled={busy || needTeam || (!isAdmin() && phase() !== 'open')}>{busy ? 'Mengecek…' : 'Submit flag'}</button>
        </form>
        {#if c.max_attempts}<p class="help">Percobaan terpakai: {c.attempts} dari {c.max_attempts}.</p>{/if}
      {/if}
      {#if result}<p class="note {result[0]}" role="status">{result[1]}</p>{/if}

    {/if}
  </div>
</dialog>

<style>
  .tb { position: sticky; top: 0; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: .5rem .6rem .5rem 1.2rem; border-bottom: var(--b); } .tb span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .in { padding: 1.5rem 1.6rem 1.8rem; gap: 1.2rem; } h2 { font-size: clamp(1.9rem, 5vw, 2.7rem); color: var(--link); } h2.done { color: var(--visited); }
  dl { display: flex; margin: 0; border: var(--b); } dl > div { flex: 1; padding: .6rem .9rem; } dl > div + div { border-left: var(--b); } dt { font-weight: 600; font-size: .86rem; } dd { margin: 0; font-size: 1.45rem; font-weight: 800; line-height: 1.15; letter-spacing: -.02em; }
  .tabs { display: flex; border-bottom: var(--b); } .tabs button { padding: .5rem 1.1rem; border: var(--b); border-bottom: 0; background: var(--hair); font-weight: 700; cursor: pointer; } .tabs button + button { border-left: 0; } .tabs button[aria-pressed='true'] { background: #fff; margin-bottom: -3px; padding-bottom: calc(.5rem + 3px); }
  .conn { display: flex; gap: .8rem; align-items: center; justify-content: space-between; padding: .6rem .7rem .6rem 1rem; background: var(--ink); color: var(--lime); overflow-wrap: anywhere; } .conn a { color: var(--lime); }
.get { gap: .7rem; } .get h3 { font-size: 1.2rem; }
  .nt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .hint { padding: .75rem 1rem; border: 2px dashed var(--ink); }
  .submit input { flex: 1 1 14rem; width: auto; min-height: 3.1rem; } .submit .btn { min-height: 3.1rem; }
  ol { list-style: none; margin: 0; padding: 0; max-height: 20rem; overflow-y: auto; } li { display: flex; align-items: center; gap: .8rem; padding: .5rem 0; } li .t { margin-left: auto; font-size: .9rem; }
  @media (max-width: 480px) { .in { padding: 1.1rem; } dl > div { padding: .5rem .6rem; } dd { font-size: 1.15rem; } }
</style>
