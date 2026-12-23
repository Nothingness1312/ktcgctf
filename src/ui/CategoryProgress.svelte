<script>
  import CatIcon from './CatIcon.svelte'
  import { cat } from '../lib/brand.js'
  // items: [{ name, done, total? }]
  let { items } = $props()
  const top = $derived(Math.max(1, ...items.map((i) => i.done)))
</script>
<div class="cp">{#each items as i (i.name)}
  <div><CatIcon name={i.name} size={32} /><div class="g"><div class="l"><b>{i.name}</b><span class="muted">{i.done}{i.total != null ? ` / ${i.total}` : ' solve'}</span></div>
    <div class="bar" style="--c: {cat(i.name).color}"><i style="width: {(i.done / (i.total ?? top)) * 100}%"></i></div></div></div>{/each}</div>
<style>
  .cp { display: grid; gap: 1rem; } .cp > div { display: flex; align-items: center; gap: .85rem; } .g { flex: 1; min-width: 0; display: grid; gap: .4rem; } .l { display: flex; justify-content: space-between; font-size: .92rem; font-variant-numeric: tabular-nums; } b { font-weight: 600; }
</style>
