<script>
  import { ask, attempt, loadMe } from '../lib/state.svelte.js'
  import { rpc } from '../lib/supabase.js'
  // user: { id, username, status }
  let { user, onchange, small = true } = $props()
  let busy = $state(false)
  async function act(fn, msg) {
    busy = true
    await attempt(async () => { await rpc(fn, { p_user: user.id }); await Promise.all([onchange?.(), loadMe()]) }, msg)
    busy = false
  }
  const c = $derived(['btn', { small }])
</script>
{#if user.status === 'none'}<button class={[c, 'primary']} disabled={busy} onclick={() => act('friend_add', 'Permintaan terkirim.')}>Tambah teman</button>
{:else if user.status === 'outgoing'}<button class={c} disabled={busy} onclick={() => act('friend_remove', 'Permintaan dibatalkan.')}>Batalkan permintaan</button>
{:else if user.status === 'incoming'}<span class="row"><button class={[c, 'primary']} disabled={busy} onclick={() => act('friend_add', `Kamu dan ${user.username} sekarang berteman.`)}>Terima</button><button class={c} disabled={busy} onclick={() => act('friend_remove')}>Tolak</button></span>
{:else if user.status === 'friends'}<button class={[c, 'danger']} disabled={busy} onclick={async () => (await ask(`Hapus ${user.username} dari daftar teman?`)) && act('friend_remove', 'Teman dihapus.')}>Hapus teman</button>{/if}
