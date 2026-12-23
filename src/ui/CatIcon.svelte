<script>
  import { cat } from '../lib/brand.js'
  let { name, size = 40 } = $props()
  const c = $derived(cat(name))
</script>
<span style="width: {size * 1.35}px; height: {size}px; font-size: {size * (c.code.length > 4 ? 0.24 : 0.3)}px; background: {c.color}" aria-hidden="true">{c.code}</span>
<style>span { display: grid; place-items: center; flex: none; border: 2px solid var(--ink); font-family: var(--mono); font-weight: 750; letter-spacing: -.04em; color: var(--ink); }</style>
