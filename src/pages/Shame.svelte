<script>
  import { rpc } from '../lib/supabase.js'
  import { when } from '../lib/format.js'
  import Avatar from '../ui/Avatar.svelte'
  import Skeleton from '../ui/Skeleton.svelte'
  let list = $state(null), error = $state('')
  rpc('wall_of_shame').then((d) => (list = d)).catch((e) => (error = e.message))
  const WHY = { decoy: 'Mengirim flag palsu', bait: 'Mengirim flag jebakan yang cuma kebaca AI', bot: 'Browser-nya dikendalikan bot', manual: 'Submit flag tanpa laporan yang sah di tiket' }
</script>

<div class="stack" style="gap: 1.6rem">
  <div class="stack" style="gap: .6rem"><h1>Wall of Shame</h1><p class="lead">Mereka yang ketauan jadi AI slopper. Salah tangkap? Buka tiket di Discord, panitia bisa menghapus namamu.</p></div>
  {#if error}<p class="note bad">{error}</p>{:else if !list}<Skeleton kind="tiles" rows={3} />
  {:else if !list.length}<p class="empty">Masih kosong. Semua peserta sejauh ini pakai otak sendiri.</p>
  {:else}<ul>{#each list as s (s.username)}<li>
    <div class="tb mono"><span>418 AI Slopper</span><b>{s.hits}×</b></div>
    <div class="in"><Avatar name={s.username} url={s.avatar} size={72} /><div><a href="/u/{s.username}">{s.username}</a><p>{WHY[s.kind]}</p><small>{when(s.last_at)}</small></div></div></li>{/each}</ul>{/if}
</div>

<style>
  .lead { font-size: 1.15rem; max-width: 60ch; } ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr)); } li { border: var(--b); background: #fff; box-shadow: 6px 6px 0 var(--ink); min-width: 0; }
  .tb { display: flex; justify-content: space-between; padding: .45rem .8rem; background: var(--bad-bg); border-bottom: var(--b); } .in { display: flex; gap: 1rem; padding: 1.1rem; } .in > div { min-width: 0; display: grid; gap: .25rem; align-content: start; } a { justify-self: start; font-size: 1.4rem; font-weight: 800; overflow-wrap: anywhere; line-height: 1.15; } small { color: var(--muted); font-size: .9rem; }
</style>
