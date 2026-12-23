<script>
  let { name, url = '', size = 30 } = $props()
  // Gagal memuat → tampilkan inisial, lalu coba lagi dua kali sebelum menyerah.
  let broken = $state(''), tries = 0, timer
  function failed() {
    broken = url
    if (tries < 2) timer = setTimeout(() => (broken = ''), [1500, 4000][tries++])
  }
  $effect(() => { url; tries = 0; return () => clearTimeout(timer) })
  const src = $derived(/^https:\/\//i.test(url ?? '') && url !== broken ? url : '')
  const HUES = ['#62e6ff', '#ffb02e', '#5ff0b0', '#ff9de6', '#b9a5ff', '#ff7a59', '#c9ff2f', '#8ec5ff']
  const bg = $derived(HUES[[...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length])
</script>
{#if src}<img {src} alt="" width={size} height={size} style="width: {size}px; height: {size}px" loading="lazy" referrerpolicy="no-referrer" onerror={failed} />
{:else}<span style="width: {size}px; height: {size}px; font-size: {size * 0.42}px; background: {bg}" aria-hidden="true">{name.replace(/[^a-z0-9]/gi, '').slice(0, 2).toUpperCase() || '?'}</span>{/if}
<style>img { display: block; flex: none; object-fit: cover; border: 2px solid var(--ink); background: #fff; } span { display: grid; place-items: center; flex: none; border: 2px solid var(--ink); color: var(--ink); font-weight: 800; line-height: 1; letter-spacing: -.02em; }</style>
