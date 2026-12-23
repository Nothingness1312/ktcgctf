<script>
  import { q, sb } from '../lib/supabase.js'
  import { md, when } from '../lib/format.js'
  let news = $state(null)
  const load = () => q(sb.from('announcements').select('*').order('id', { ascending: false }).limit(10)).then((d) => (news = d)).catch(() => {})
  load()
  $effect(() => { addEventListener('announcement', load); return () => removeEventListener('announcement', load) })
</script>
{#if news?.length}<section class="stack"><h2>Pengumuman</h2>
  {#each news as n (n.id)}<article class="panel"><div class="row between"><h3>{n.title}</h3><small class="muted">{when(n.created_at)}</small></div>{#if n.body}<div class="prose">{@html md(n.body)}</div>{/if}</article>{/each}</section>{/if}
<style>.prose { margin-top: .5rem; }</style>
