<script>
  let { page = $bindable(), total, size } = $props()
  const pages = $derived(Math.max(1, Math.ceil(total / size)))
</script>
{#if pages > 1}<div class="row"><button class="btn small" disabled={page === 0} onclick={() => page--}>Sebelumnya</button><span class="muted">Halaman {page + 1} dari {pages}</span><button class="btn small" disabled={page + 1 >= pages} onclick={() => page++}>Berikutnya</button></div>{/if}
