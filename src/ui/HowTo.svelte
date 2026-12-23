<script>
  // Alur ala bug bounty: temukan celah → lapor lewat tiket Discord → dapat flag → submit di sini.
  import { DISCORD } from '../lib/brand.js'
  const STEPS = [
    ['Cari celahnya', 'Pilih soal, lalu uji target yang tertulis di dalamnya. Celahnya nyata, jadi tidak ada flag yang disembunyikan di sana.'],
    ['Buka tiket di Discord', 'Jelaskan kerentanannya apa, langkah mengulanginya, dampaknya, dan buktinya.'],
    ['Terima flag', 'Panitia memeriksa laporanmu. Kalau valid, flag-nya dikirim di tiket itu.'],
    ['Submit di sini', 'Masukkan flag ke soalnya. Poin langsung masuk ke skormu.'],
  ]
</script>

<ol>{#each STEPS as [t, d], i}<li><b class="n">{i + 1}</b><div><h3>{t}</h3><p>{d}</p>{#if i === 1 && DISCORD}<a href={DISCORD} target="_blank" rel="noopener noreferrer">Buka Discord</a>{/if}</div></li>{/each}</ol>

<style>
  ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr)); gap: 3px; background: var(--ink); border: var(--b); }
  li { display: flex; gap: .9rem; padding: 1.2rem; background: #fff; } .n { flex: none; width: 2.1rem; height: 2.1rem; display: grid; place-items: center; background: var(--lime); border: var(--b); font-size: 1.1rem; } h3 { font-size: 1.25rem; margin-bottom: .3rem; }
</style>
