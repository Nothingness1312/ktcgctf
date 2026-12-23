<script>
  import { num, when } from '../lib/format.js'
  // Grafik tangga skor 8 besar. Tabel papan skor di bawahnya berfungsi sebagai tampilan data.
  let { data, until = null } = $props()
  let w = $state(800), hover = $state(null)
  const H = 300, L = 46, R = 14, T = 12, B = 28

  // Warna mengikuti akun, bukan peringkat: slot dipertahankan selama akun tetap di 8 besar.
  const slots = new Map()
  const series = $derived.by(() => {
    const top = data.rows.slice(0, 8)
    for (const id of slots.keys()) if (!top.some((r) => r.id === id)) slots.delete(id)
    return top.map((r) => {
      if (!slots.has(r.id)) slots.set(r.id, [1, 2, 3, 4, 5, 6, 7, 8].find((s) => ![...slots.values()].includes(s)))
      let sum = 0
      const pts = data.events.filter((e) => e.id === r.id).map((e) => ({ t: Date.parse(e.at), v: (sum += e.points) }))
      return { id: r.id, name: r.name, color: `var(--s${slots.get(r.id)})`, pts }
    })
  })
  const t0 = $derived(Date.parse(data.events[0].at))
  const last = $derived(Date.parse(data.events.at(-1).at))
  const t1 = $derived(Math.max(until ?? 0, last, t0 + 60_000))
  const max = $derived.by(() => {
    const m = Math.max(10, ...series.flatMap((s) => s.pts.map((p) => p.v)))
    const step = 10 ** Math.floor(Math.log10(m)) / 2
    return Math.ceil(m / step) * step
  })
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (w - L - R)
  const y = (v) => H - B - (Math.max(v, 0) / max) * (H - T - B)
  const path = (s) => `M${x(t0)} ${y(0)}` + s.pts.map((p) => `H${x(p.t)}V${y(p.v)}`).join('') + `H${x(t1)}`
  const at = (s, t) => s.pts.findLast((p) => p.t <= t)?.v ?? 0
  const ticks = $derived((w > 560 ? [0, 0.25, 0.5, 0.75, 1] : [0, 1]).map((f) => t0 + f * (t1 - t0)))

  function move(e) {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left
    const t = Math.min(t1, Math.max(t0, t0 + ((px - L) / (w - L - R)) * (t1 - t0)))
    hover = { t, rows: series.map((s) => ({ ...s, v: at(s, t) })).sort((a, b) => b.v - a.v) }
  }
</script>

<figure class="panel">
  <figcaption><h2>Pergerakan 8 besar</h2></figcaption>
  <div class="legend">{#each series as s (s.id)}<span><i style="background: {s.color}"></i>{s.name}</span>{/each}</div>
  <div class="plot" bind:clientWidth={w}>
    <svg width={w} height={H} role="img" aria-label="Grafik skor 8 besar terhadap waktu; angka akhirnya ada di tabel" onpointermove={move} onpointerdown={move} onpointerleave={() => (hover = null)}>
      {#each [0, 0.5, 1] as f}
        <line x1={L} x2={w - R} y1={y(max * f)} y2={y(max * f)} stroke="var(--hair)" />
        <text x={L - 8} y={y(max * f) + 4} text-anchor="end">{num(max * f)}</text>
      {/each}
      {#each ticks as t, i}<text x={x(t)} y={H - 8} text-anchor={i === 0 ? 'start' : i === ticks.length - 1 ? 'end' : 'middle'}>{when(t)}</text>{/each}
      {#each series as s (s.id)}<path d={path(s)} fill="none" stroke={s.color} stroke-width="2.5" />{/each}
      {#if hover}
        <line x1={x(hover.t)} x2={x(hover.t)} y1={T} y2={H - B} stroke="var(--muted)" />
        {#each hover.rows as s (s.id)}<circle cx={x(hover.t)} cy={y(s.v)} r="4" fill={s.color} stroke="var(--surface)" stroke-width="2" />{/each}
      {/if}
    </svg>
    {#if hover}
      <div class="tip" style={x(hover.t) > w / 2 ? `right: ${w - x(hover.t) + 12}px` : `left: ${x(hover.t) + 12}px`}>
        <div class="muted">{when(hover.t)}</div>
        {#each hover.rows as s (s.id)}<div class="r"><i style="background: {s.color}"></i><span>{s.name}</span><b>{num(s.v)}</b></div>{/each}
      </div>
    {/if}
  </div>
</figure>

<style>
  figure { margin: 0; display: grid; gap: .8rem; }
  .legend { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; font-size: .88rem; } .legend span { display: flex; align-items: center; gap: .4rem; overflow-wrap: anywhere; }
  i { width: 12px; height: 4px; border-radius: 2px; flex: none; }
  .plot { position: relative; min-width: 0; } svg { display: block; touch-action: pan-y; } text { font-size: 12px; fill: var(--muted); font-variant-numeric: tabular-nums; }
  .tip { position: absolute; top: 8px; min-width: 10rem; max-width: 15rem; padding: .5rem .7rem; background: var(--surface); border: 2px solid var(--ink); font-size: .85rem; pointer-events: none; }
  .r { display: flex; align-items: center; gap: .45rem; } .r span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .r b { font-variant-numeric: tabular-nums; }
</style>
