<script>
  import Skeleton from '../ui/Skeleton.svelte'
  import { ask, app, attempt } from '../lib/state.svelte.js'
  import { q, rpc, sb } from '../lib/supabase.js'
  import { when, num } from '../lib/format.js'
  import Pager from './Pager.svelte'
  let search = $state(''), page = $state(0), data = $state(null), error = $state(''), seq = 0
  async function load() {
    const n = ++seq
    try { const d = await rpc('admin_users', { p_search: search, p_limit: 50, p_offset: page * 50 }); if (n === seq) data = d } catch (e) { error = e.message }
  }
  $effect(() => { search; page; const t = setTimeout(load, 200); return () => clearTimeout(t) })
  // Peserta yang pernah kena jebakan AI. Kosong bila migrasinya belum dijalankan.
  let slop = $state({})
  const loadSlop = async () => { const { data } = await sb.from('slop').select('user_id, kind, hits'); slop = Object.fromEntries((data ?? []).map((x) => [x.user_id, x])) }
  loadSlop()
  const brand = async (u) => (await ask(`Cap ${u.username} sebagai AI slopper? Namanya langsung tampil di Wall of Shame.`)) && attempt(async () => { await rpc('admin_mark_slop', { p_user: u.id }); await loadSlop() }, 'Masuk Wall of Shame.')
  const pardon = (u) => attempt(async () => { await q(sb.from('slop').delete().eq('user_id', u.id)); await loadSlop() }, 'Tanda AI slopper dihapus.')
  const set = async (u, v, warn) => (!warn || (await ask(warn))) && attempt(async () => { await q(sb.from('profiles').update(v).eq('id', u.id)); await load() }, 'Tersimpan.')
  // Password sementara hanya ada di layar ini; tidak disimpan di mana pun.
  let fresh = $state(null), copied = $state(false)
  const resetPass = async (u) => (await ask(`Reset password ${u.username}? Password lamanya langsung tidak berlaku dan dia keluar dari semua perangkat.`)) && attempt(async () => { copied = false; fresh = { username: u.username, pass: await rpc('admin_reset_password', { p_user: u.id }) }; scrollTo({ top: 0 }) })
  const copyPass = () => attempt(async () => { await navigator.clipboard.writeText(fresh.pass); copied = true })
  const del = async (u) => (await ask(`Hapus akun ${u.username} secara permanen?${app.config.team_mode ? '' : ' Semua solve-nya ikut hilang.'}`)) && attempt(async () => { await rpc('admin_delete_user', { p_user: u.id }); await load() }, 'Akun dihapus.')
</script>

<h1>Peserta</h1>
{#if fresh}<div class="note good stack" role="status"><p>Password sementara untuk <b>{fresh.username}</b>. Kirim di tiketnya, lalu minta dia menggantinya di halaman Akun. Password ini tidak bisa dilihat lagi setelah ditutup.</p>
  <code class="mono" style="font-size: 1.15rem; overflow-wrap: anywhere">{fresh.pass}</code><div class="row"><button class="btn small" onclick={copyPass}>{copied ? 'Tersalin' : 'Salin'}</button><button class="btn small" onclick={() => (fresh = null)}>Tutup</button></div></div>{/if}
<input type="search" placeholder="Cari username atau email" aria-label="Cari peserta" bind:value={search} oninput={() => (page = 0)} style="max-width: 22rem" />
{#if error}<p class="note bad">{error}</p>{:else if !data}<Skeleton rows={8} />{:else}
  <p class="muted">{num(data.total)} akun</p>
  <div class="table"><table><thead><tr><th>Username</th><th>Tim</th><th class="n">Terdaftar</th><th></th></tr></thead><tbody>
    {#each data.rows as u (u.id)}<tr>
      <td><a href="/u/{u.username}"><b>{u.username}</b></a>{#if slop[u.id]}{' '}<button class="tag warn" style="cursor: pointer" title="Klik untuk menghapus tanda ini" onclick={() => pardon(u)}>AI slopper {slop[u.id].hits}×, {slop[u.id].kind === 'bot' ? 'browser bot' : slop[u.id].kind === 'manual' ? 'dicap admin' : slop[u.id].kind === 'decoy' ? 'flag palsu' : 'flag jebakan'}</button>{/if} {#if u.role === 'admin'}<span class="tag warn">Admin</span>{/if} {#if u.banned}<span class="tag bad">Diblokir</span>{/if} {#if u.hidden}<span class="tag">Disembunyikan</span>{/if} {#if !u.confirmed}<span class="tag">Belum konfirmasi</span>{/if}<br /><span class="muted">{u.email}</span></td>
      <td>{#if u.team}{u.team} <button class="btn small" onclick={() => set(u, { team_id: null }, `Keluarkan ${u.username} dari tim ${u.team}? Poin tim tidak berubah.`)}>Keluarkan</button>{:else}–{/if}</td>
      <td class="n muted">{when(u.created_at)}</td>
      <td>{#if u.id !== app.me.id}<div class="row" style="justify-content: end">
        <button class="btn small" onclick={() => set(u, { role: u.role === 'admin' ? 'player' : 'admin' }, u.role === 'admin' ? `Cabut akses admin ${u.username}?` : `Jadikan ${u.username} admin? Admin bisa melihat semua flag.`)}>{u.role === 'admin' ? 'Cabut admin' : 'Jadikan admin'}</button>
        {#if u.role === 'player' && !slop[u.id]}<button class="btn small" onclick={() => brand(u)}>Cap AI slopper</button>{/if}
        <button class="btn small" onclick={() => set(u, { hidden: !u.hidden })}>{u.hidden ? 'Tampilkan' : 'Sembunyikan'}</button>
        <button class="btn small" onclick={() => set(u, { banned: !u.banned }, u.banned ? '' : `Blokir ${u.username}?`)}>{u.banned ? 'Buka blokir' : 'Blokir'}</button>
        {#if u.role === 'player'}<button class="btn small" onclick={() => resetPass(u)}>Reset password</button>{/if}
        <button class="btn small danger" onclick={() => del(u)}>Hapus</button></div>{:else}<span class="muted">Ini kamu</span>{/if}</td></tr>
    {:else}<tr><td colspan="4" class="empty">Tidak ditemukan.</td></tr>{/each}</tbody></table></div>
  <Pager bind:page total={data.total} size={50} />
{/if}
