<script>
  // Kerangka halaman saat data pertama kali dimuat. Selama terpasang, bar di bawah address bar ikut berjalan.
  import { onMount } from 'svelte'
  import { app } from '../lib/state.svelte.js'
  let { kind = 'table', rows = 6 } = $props()
  onMount(() => { app.pending++; return () => { app.pending-- } })
  const W = [62, 44, 78, 53, 70, 38, 58, 49]
</script>

{#snippet line(w, h = 14)}<i style="width: {w}%; height: {h}px"></i>{/snippet}
{#snippet list(n)}{#each { length: n } as _, k}<div class="li"><i class="sq"></i><span>{@render line(W[k % 8])}{@render line(W[(k + 3) % 8] / 2, 10)}</span></div>{/each}{/snippet}

<div class="sk" role="status" aria-label="Memuat">
  {#if kind === 'tiles'}
    <div class="tiles">{#each { length: rows } as _, k}<div class="box tile" style="--k: {k}"><div class="tb">{@render line(W[k % 8], 12)}</div><div class="bd">{@render line(W[(k + 2) % 8] + 15, 26)}{@render line(40, 12)}<div class="ft"><i style="width: 5rem; height: 34px"></i><i style="width: 3.500rem; height: 26px"></i></div></div></div>{/each}</div>
  {:else if kind === 'profile'}
    <div class="box head"><i style="width: 116px; height: 116px"></i><span>{@render line(45, 40)}{@render line(60)}{@render line(30)}</span></div>
    {@render stats()}<div class="box pad">{@render list(4)}</div>
  {:else if kind === 'dashboard'}
    {@render stats()}<div class="cols"><div class="box pad">{@render list(5)}</div><div class="box pad">{@render list(5)}</div></div>
  {:else if kind === 'board'}
    <div class="box podium"><div></div><div></div><div></div></div><div class="box" style="height: 20rem"></div><div class="box pad">{@render list(rows)}</div>
  {:else}<div class="box pad">{@render list(rows)}</div>{/if}
</div>
{#snippet stats()}<div class="box stats">{#each { length: 4 } as _, k}<div>{@render line(W[k], 12)}{@render line(35, 32)}</div>{/each}</div>{/snippet}

<style>
  /* Jeda sebentar supaya koneksi cepat tidak berkedip. */
  .sk { display: grid; gap: 1.4rem; animation: show 1ms .14s both; } @keyframes show { from { visibility: hidden; } }
  .box { border: var(--b); background: #fff; } .pad { padding: 1.35rem; display: grid; gap: 1.1rem; }
  i { display: block; background: var(--hair); animation: blink 1.1s steps(2, jump-none) infinite; } @keyframes blink { from { background: var(--hair); } to { background: #e4e4ef; } }
  span { flex: 1; min-width: 0; display: grid; gap: .55rem; align-content: center; } .li { display: flex; gap: 1rem; align-items: center; } .sq { width: 48px; height: 36px; flex: none; }
  .tiles { display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fill, minmax(min(100%, 18rem), 1fr)); } .tile { box-shadow: 6px 6px 0 var(--ink); } .tile i { animation-delay: calc(var(--k) * .09s); }
  .tb { height: 2.6rem; display: flex; align-items: center; padding: 0 .8rem; border-bottom: var(--b); background: var(--sunk); } .bd { padding: 1.1rem 1rem .9rem; display: grid; gap: .6rem; } .ft { display: flex; justify-content: space-between; align-items: end; margin-top: 1.1rem; }
  .head { display: flex; gap: 1.6rem; padding: 1.35rem; box-shadow: 8px 8px 0 var(--ink); } .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr)); } .stats > div { padding: .9rem 1.2rem; display: grid; gap: .5rem; box-shadow: 0 0 0 1.5px var(--ink); }
  .cols { display: grid; gap: 1.4rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr)); } .podium { display: grid; grid-template-columns: 1.5fr 1.15fr 1fr; height: 10.4rem; box-shadow: 8px 8px 0 var(--ink); } .podium div + div { border-left: var(--b); } .podium div { background: var(--sunk); }
  @media (max-width: 760px) { .podium { grid-template-columns: 1fr; height: 16rem; } .podium div + div { border-left: 0; border-top: var(--b); } }
</style>
