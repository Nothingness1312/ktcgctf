<script>
  import Overview from './Overview.svelte'
  import Challenges from './Challenges.svelte'
  import Users from './Users.svelte'
  import Teams from './Teams.svelte'
  import Submissions from './Submissions.svelte'
  import Awards from './Awards.svelte'
  import Announcements from './Announcements.svelte'
  import Settings from './Settings.svelte'
  let { tab } = $props()
  const TABS = {
    overview: ['Ringkasan', Overview], challenges: ['Soal', Challenges], submissions: ['Submission', Submissions],
    users: ['Peserta', Users], teams: ['Tim', Teams], awards: ['Poin manual', Awards],
    announcements: ['Pengumuman', Announcements], settings: ['Pengaturan', Settings],
  }
  const Current = $derived((TABS[tab] ?? TABS.overview)[1])
</script>

<div class="admin">
  <nav aria-label="Panel admin">{#each Object.entries(TABS) as [k, [label]]}<a href="/admin/{k}" aria-current={tab === k ? 'page' : undefined}>{label}</a>{/each}</nav>
  <div class="stack" style="gap: 1.4rem"><Current /></div>
</div>

<style>
  .admin { display: grid; gap: 1.6rem; grid-template-columns: minmax(0, 1fr); } nav { display: flex; gap: .4rem; overflow-x: auto; }
  a { padding: .35rem .8rem; border: 2px solid var(--ink); background: #fff; color: var(--ink); font-weight: 700; text-decoration: none; white-space: nowrap; outline-offset: -3px; } a:hover { background: var(--sunk); color: var(--ink); } a[aria-current] { background: var(--ink); color: #fff; }
</style>
