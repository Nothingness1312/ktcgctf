<script>
  // Pengganti confirm() bawaan browser, yang bisa diblokir browser sehingga tombol tampak mati.
  import { app } from '../lib/state.svelte.js'
  let el, no
  let sure = false
  const { text, yes, resolve } = app.ask
  const [, title, detail] = text.match(/^(.*?\?)\s*(.*)$/s) ?? [, text, '']
  $effect(() => { el.showModal(); no.focus() })
  function closed() { app.ask = null; resolve(sure) }
</script>

<dialog bind:this={el} onclose={closed} onclick={(e) => e.target === el && el.close()} aria-labelledby="ask-t">
  <div class="stack"><h2 id="ask-t">{title}</h2>{#if detail}<p>{detail}</p>{/if}
    <div class="row end"><button class="btn" bind:this={no} onclick={() => el.close()}>Batal</button><button class="btn danger" onclick={() => { sure = true; el.close() }}>{yes}</button></div></div>
</dialog>

<style>
  dialog { width: min(30rem, calc(100vw - 2.2rem)); } .stack { padding: 1.5rem; } h2 { overflow-wrap: anywhere; } .end { justify-content: end; margin-top: .4rem; }
</style>
