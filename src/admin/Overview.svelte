<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { rpc } from '../lib/supabase.js'
  import { num } from '../lib/format.js'
  import { app } from '../lib/state.svelte.js'
  let s = $state(null), error = $state('')
  rpc('admin_stats').then((d) => (s = d)).catch((e) => (error = e.message))
</script>

<h1>Ringkasan</h1>
{#if error}<p class="note bad">{error}</p>{:else if !s}<Skeleton kind="dashboard" />{:else}
  <dl class="stats">
    <div class="stat"><dt>Peserta</dt><dd>{num(s.users)}</dd></div>
    {#if app.config.team_mode}<div class="stat"><dt>Tim</dt><dd>{num(s.teams)}</dd></div>{/if}
    <div class="stat"><dt>Soal tampil</dt><dd>{s.visible} <small>dari {s.challenges}</small></dd></div>
    <div class="stat"><dt>Submission</dt><dd>{num(s.submissions)}</dd></div>
    <div class="stat"><dt>Submission benar</dt><dd>{s.submissions ? Math.round((s.correct / s.submissions) * 100) : 0}<small>%</small></dd></div>
  </dl>
  {#if s.per_challenge.some((c) => c.no_flag)}<p class="note warn">Belum punya flag: {s.per_challenge.filter((c) => c.no_flag).map((c) => c.title).join(', ')}. Soal ini tidak bisa diselesaikan.</p>{/if}
  {#if s.per_challenge.length}
    <div class="table"><table><thead><tr><th>Soal</th><th>Status</th><th class="n">Nilai kini</th><th class="n">Solve</th><th class="n">Jawaban salah</th></tr></thead>
      <tbody>{#each s.per_challenge as c (c.id)}<tr><td><b>{c.title}</b> <span class="muted">{c.category}</span></td><td><span class={['tag', { good: c.state === 'visible' }]}>{c.state === 'visible' ? 'Tampil' : 'Tersembunyi'}</span></td><td class="n">{c.value}</td><td class="n">{c.solves}</td><td class="n">{c.wrong}</td></tr>{/each}</tbody></table></div>
  {:else}<p class="empty">Belum ada soal. <a href="/admin/challenges">Buat soal pertama</a></p>{/if}
{/if}
