<script>
  import { app } from '../lib/state.svelte.js'
  import { brandName } from '../lib/brand.js'
  let { size = 28 } = $props()
</script>
<span class="logo" style="font-size: {size * 0.8}px"><svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" fill="#0c0c14" /><path d="M7 6h5v20H7zM13.500 6H27l-4.500 5L27 16H13.500zM13.500 17.500h6L26 26h-6.500z" fill="#c9ff2f" /></svg><span>{brandName(app.config)}</span></span>
<style>.logo { display: inline-flex; align-items: center; gap: .5em; font-weight: 800; letter-spacing: -.02em; line-height: 1.2; min-width: 0; } .logo > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } svg { flex: none; }</style>
