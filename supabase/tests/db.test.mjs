// Tes integrasi aturan & keamanan database. HANYA untuk Supabase lokal: tes ini mereset progres.
//   npx supabase start && npm run test:db
import { createClient } from '@supabase/supabase-js'
import { execSync } from 'node:child_process'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'

const env = Object.fromEntries(execSync('npx supabase status -o env', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  .split('\n').map((l) => l.match(/^(\w+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]))
const URL_ = env.API_URL
assert.match(URL_, /127\.0\.0\.1|localhost/, 'tes hanya boleh berjalan di Supabase lokal')
const mk = (key) => createClient(URL_, key, { auth: { persistSession: false } })
const root = mk(env.SERVICE_ROLE_KEY), anon = mk(env.ANON_KEY)
const run = Date.now().toString(36)
const ago = (s) => new Date(Date.now() - s * 1000).toISOString()

const ok = (r) => { if (r.error) throw new Error(r.error.message); return r.data }
const rpc = async (c, fn, args) => ok(await c.rpc(fn, args))
const fails = async (p, re) => { const r = await p; assert.ok(r.error, 'seharusnya gagal'); if (re) assert.match(r.error.message, re) }
const settings = async (v) => ok(await root.from('settings').update(v).eq('id', 1))
const wipe = async () => { for (const [t, c] of [['solves', 'account_id'], ['submissions', 'account_id'], ['hint_unlocks', 'account_id'], ['awards', 'account_id']]) ok(await root.from(t).delete().not(c, 'is', null)) }
const base = { starts_at: null, ends_at: null, freeze_at: null, paused: false, registration_open: true, scoreboard: 'users', wrong_per_minute: 10 }
async function user(name) {
  const c = mk(env.ANON_KEY)
  const d = ok(await c.auth.signUp({ email: `${name}_${run}@test.local`, password: 'rahasia123', options: { data: { username: `${name}_${run}` } } }))
  c.uid = d.user.id
  return c
}
let passed = 0
const test = async (name, fn) => {
  try { await fn(); passed++; console.log('  ok   ' + name) } catch (e) { process.exitCode = 1; console.log('  GAGAL ' + name + '\n       ' + (e.stack || e)) }
}

await settings(base); await wipe(); await settings({ team_mode: false, max_team_size: 2 })
const [admin, a, b, c, v] = await Promise.all(['adm', 'ana', 'budi', 'citra', 'viona'].map(user))
ok(await root.from('profiles').update({ role: 'admin' }).eq('id', admin.uid))
const save = (o) => rpc(admin, 'admin_save_challenge', { p: { category: 'Web', state: 'visible', scoring: 'static', initial: 100, flags: [{ value: 'flag{x}' }], ...o, title: `${o.title} ${run}` } })
const get = async (cl, id) => (await rpc(cl, 'list_challenges')).find((x) => x.id === id)
const submit = (cl, id, f = 'flag{x}') => rpc(cl, 'submit_flag', { p_challenge: id, p_flag: f })
const row = async (cl, who) => (await rpc(cl, 'get_scoreboard')).rows.find((r) => r.id === who.uid)

const stat = await save({ title: 'Statis', hints: [{ content: 'rahasia-hint', cost: 40 }] })
const dyn = await save({ title: 'Dinamis', scoring: 'dynamic', initial: 500, minimum: 100, decay: 2, first_blood_bonus: 25 })
const hid = await save({ title: 'Sembunyi', state: 'hidden' })
const pre = await save({ title: 'Lanjutan', requires: [stat], description: 'isi-terkunci' })

await test('pemain & anon tidak bisa membaca/menulis tabel sensitif', async () => {
  for (const t of ['flags', 'hints', 'challenges', 'submissions', 'solves', 'profiles', 'teams', 'awards', 'hint_unlocks', 'friendships', 'slop']) {
    assert.deepEqual(ok(await a.from(t).select('*')), [], t)
    await fails(anon.from(t).select('*'))
  }
  ok(await a.from('profiles').update({ role: 'admin' }).eq('id', a.uid))
  assert.equal((await rpc(a, 'me')).role, 'player')
  await fails(a.from('solves').insert({ challenge_id: stat, account_id: a.uid }))
  ok(await a.from('settings').update({ name: 'diretas' }).eq('id', 1))
  assert.notEqual((await rpc(a, 'get_config')).name, 'diretas')
})
await test('RPC admin menolak pemain; anon tidak bisa submit', async () => {
  for (const [f, x] of [['admin_stats'], ['admin_users'], ['admin_submissions'], ['admin_awards'], ['admin_reset_progress'], ['admin_save_challenge', { p: { title: 'x', category: 'y' } }], ['admin_delete_user', { p_user: b.uid }], ['admin_revoke_solve', { p_challenge: stat, p_account: a.uid }]]) {
    await fails(a.rpc(f, x), /admin/i); await fails(anon.rpc(f, x))
  }
  await fails(anon.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' })); await fails(anon.rpc('list_challenges'))
})
await test('soal tersembunyi & terkunci tidak bocor', async () => {
  assert.equal(await get(a, hid), undefined)
  await fails(a.rpc('submit_flag', { p_challenge: hid, p_flag: 'flag{x}' }), /tidak tersedia/)
  const l = await get(a, pre); assert.equal(l.locked, true); assert.equal(l.description, undefined)
  await fails(a.rpc('submit_flag', { p_challenge: pre, p_flag: 'flag{x}' }), /tidak tersedia/)
  assert.ok(!JSON.stringify(await rpc(a, 'list_challenges')).match(/flag\{x\}|rahasia-hint/))
})
await test('scoring statis, duplikat, hint, dan prasyarat', async () => {
  const h = (await get(a, stat)).hints[0]
  await fails(a.rpc('unlock_hint', { p_hint: h.id }), /belum cukup/)
  assert.equal((await submit(a, stat, 'salah')).status, 'incorrect')
  assert.equal((await submit(a, stat, ' flag{x} ')).status, 'correct')
  assert.equal((await submit(a, stat)).status, 'already_solved')
  assert.equal(await rpc(a, 'unlock_hint', { p_hint: h.id }), 'rahasia-hint')
  await rpc(a, 'unlock_hint', { p_hint: h.id })
  assert.equal((await rpc(a, 'me')).score, 60)
  assert.equal((await get(a, pre)).description, 'isi-terkunci')
})
await test('submit serentak hanya menghasilkan satu solve', async () => {
  const r = await Promise.all(Array.from({ length: 8 }, () => submit(b, stat)))
  assert.equal(r.filter((x) => x.status === 'correct').length, 1)
  assert.equal((await row(v, b)).score, 100)
})
await test('scoring dinamis turun untuk semua penyelesai + first blood', async () => {
  await submit(a, dyn); assert.equal((await get(a, dyn)).value, 500)
  await submit(b, dyn); assert.equal((await get(a, dyn)).value, 400)
  assert.equal((await row(v, b)).score, 500); assert.equal((await row(v, a)).score, 60 + 400 + 25)
  await submit(c, dyn); assert.equal((await get(a, dyn)).value, 100)
})
await test('ban mengeluarkan akun dari papan skor dan hitungan solve', async () => {
  ok(await admin.from('profiles').update({ banned: true }).eq('id', c.uid))
  assert.equal(await row(v, c), undefined); assert.equal((await get(a, dyn)).value, 400)
  await fails(c.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' }), /diblokir/)
  ok(await admin.from('profiles').update({ banned: false }).eq('id', c.uid))
})
await test('admin submit tidak masuk skor', async () => {
  assert.equal((await submit(admin, hid)).status, 'admin_correct'); assert.equal(await row(admin, admin), undefined)
})
await test('freeze membekukan data publik, admin tetap melihat langsung', async () => {
  ok(await root.from('solves').update({ created_at: ago(100) }).eq('account_id', b.uid))
  await settings({ freeze_at: ago(50) })
  assert.equal((await row(admin, c)).solves, 1); assert.equal(await row(v, c), undefined)
  assert.equal((await get(a, dyn)).solves, 1); assert.equal((await get(a, dyn)).solved, true)
  assert.equal((await get(admin, dyn)).solves, 3)
  await settings({ freeze_at: null })
})
await test('jendela waktu: belum mulai, selesai, jeda', async () => {
  await settings({ starts_at: ago(-100) })
  assert.deepEqual(await rpc(c, 'list_challenges'), []); await fails(c.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' }), /belum dimulai/)
  await settings({ starts_at: ago(100), ends_at: ago(50) }); await fails(c.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' }), /berakhir/)
  await settings({ starts_at: null, ends_at: null, paused: true }); await fails(c.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' }), /dijeda/)
  await settings({ paused: false })
})
await test('regex, ignore case, batas percobaan, rate limit', async () => {
  const rx = await save({ title: 'Regex', flags: [{ kind: 'regex', value: 'flag\\{[0-9]+\\}|FLAG' }, { value: 'Flag{AbC}', ignore_case: true }], max_attempts: 2 })
  assert.equal((await submit(a, rx, 'xflag{12}')).left, 1)
  assert.equal((await submit(a, rx, 'flag{12}')).status, 'correct'); assert.equal((await submit(b, rx, 'FLAG{abc}')).status, 'correct')
  await submit(c, rx, '1'); await submit(c, rx, '2'); assert.equal((await submit(c, rx, 'FLAG')).status, 'no_attempts')
  await fails(admin.rpc('admin_save_challenge', { p: { title: 'z', category: 'z', flags: [{ kind: 'regex', value: '(' }] } }), /Regex/)
  await settings({ wrong_per_minute: 3 }); await submit(c, stat, '3')
  assert.equal((await submit(c, stat)).status, 'rate_limited')
  await settings({ wrong_per_minute: 10 })
})
await test('file soal: hanya yang boleh membuka soal yang bisa mengunduh', async () => {
  const [p1, p2] = [`${stat}/a.txt`, `${hid}/b.txt`]
  await fails(a.storage.from('challenge-files').upload(`${stat}/jahat.txt`, new Blob(['x'])))
  for (const p of [p1, p2]) ok(await admin.storage.from('challenge-files').upload(p, new Blob(['isi'])))
  ok(await a.storage.from('challenge-files').createSignedUrl(p1, 60))
  await fails(a.storage.from('challenge-files').createSignedUrl(p2, 60)); await fails(anon.storage.from('challenge-files').createSignedUrl(p1, 60))
  ok(await admin.storage.from('challenge-files').remove([p1, p2]))
})
await test('edit soal mempertahankan pembelian hint', async () => {
  const h = (await get(admin, stat)).hints[0]
  await save({ id: stat, title: 'Statis', hints: [{ id: h.id, content: 'baru', cost: 40 }] })
  assert.equal((await get(a, stat)).hints[0].content, 'baru')
})
await test('award dan cabut solve', async () => {
  const before = (await row(v, b)).score
  ok(await admin.from('awards').insert({ account_id: b.uid, points: 7, reason: 'tes' })); assert.equal((await row(v, b)).score, before + 7)
  await rpc(admin, 'admin_revoke_solve', { p_challenge: stat, p_account: b.uid }); assert.equal((await row(v, b)).score, before - 93)
  assert.ok((await rpc(v, 'get_account', { p_id: b.uid })).events.length > 1)
  await fails(admin.from('settings').update({ team_mode: true }).eq('id', 1), /Reset progres/)
})
await test('teman: minta, terima, tolak, hapus, dan tidak bisa dipalsukan', async () => {
  const st = async (x, y) => (await rpc(x, 'get_profile', { p_username: y })).status, un = (n) => `${n}_${run}`
  assert.equal(await rpc(a, 'friend_add', { p_user: b.uid }), 'outgoing'); assert.equal(await rpc(a, 'friend_add', { p_user: b.uid }), 'outgoing')
  assert.equal((await rpc(b, 'me')).friend_requests, 1); assert.equal(await st(b, un('ana')), 'incoming')
  await fails(a.from('friendships').insert({ requester: b.uid, addressee: a.uid, accepted: true })); ok(await a.from('friendships').update({ accepted: true }).eq('requester', a.uid))
  assert.equal(await st(a, un('budi')), 'outgoing')
  assert.equal(await rpc(b, 'friend_add', { p_user: a.uid }), 'friends'); assert.equal((await rpc(a, 'list_friends'))[0].status, 'friends')
  await rpc(b, 'friend_remove', { p_user: a.uid }); assert.deepEqual(await rpc(a, 'list_friends'), [])
  await Promise.all([rpc(a, 'friend_add', { p_user: c.uid }), rpc(c, 'friend_add', { p_user: a.uid })]).catch(() => {}); assert.ok((await rpc(a, 'list_friends')).length <= 1)
  await fails(a.rpc('friend_add', { p_user: a.uid }), /sendiri/); await fails(anon.rpc('friend_add', { p_user: a.uid })); await fails(anon.rpc('search_users', { p_query: 'ana' }))
  assert.deepEqual((await rpc(a, 'search_users', { p_query: un('budi').toUpperCase() })).map((x) => x.id), [b.uid]); assert.deepEqual(await rpc(a, 'search_users', { p_query: 'a' }), [])
})
await test('profil publik, foto lewat tautan, dan data pribadi tidak bocor', async () => {
  await rpc(a, 'update_profile', { p_bio: 'halo', p_website: '', p_avatar: 'https://contoh.test/a.png' })
  for (const x of ['http://contoh.test/a.png', 'javascript:alert(1)', 'https://x"onerror=1', 'data:image/png;base64,AA']) await fails(a.rpc('update_profile', { p_bio: '', p_website: '', p_avatar: x }), /https/)
  const p = await rpc(b, 'get_profile', { p_username: `ANA_${run}` }); assert.equal(p.avatar, 'https://contoh.test/a.png'); assert.equal(p.bio, 'halo'); assert.ok(p.solves.length > 0)
  assert.equal(p.score, (await row(b, a)).score); assert.equal(p.rank, (await row(b, a)).rank); assert.ok(!JSON.stringify(p).includes('@test.local'))
  await fails(anon.rpc('get_profile', { p_username: `ana_${run}` }))
  ok(await admin.from('profiles').update({ hidden: true }).eq('id', a.uid)); assert.equal(await rpc(b, 'get_profile', { p_username: `ana_${run}` }), null); ok(await admin.from('profiles').update({ hidden: false }).eq('id', a.uid))
})
await test('ganti password wajib password lama; role bisa diubah langsung', async () => {
  await fails(v.auth.updateUser({ password: 'barubaru123' })); await fails(v.auth.updateUser({ password: 'barubaru123', current_password: 'ngawur123' }))
  ok(await v.auth.updateUser({ password: 'barubaru123', current_password: 'rahasia123' }))
  ok(await root.from('profiles').update({ role: 'admin' }).eq('id', v.uid)); await rpc(v, 'admin_stats'); ok(await root.from('profiles').update({ role: 'player' }).eq('id', v.uid)); await fails(v.rpc('admin_stats'), /admin/)
  await fails(root.from('profiles').update({ role: 'dewa' }).eq('id', v.uid))
})
await test('webhook: soal baru & perubahan dikabarkan, soal tersembunyi/terjadwal dan flag tidak bocor', async () => {
  const sql = (s) => execSync('docker exec -i supabase_db_sitectf psql -U postgres -qtA -v ON_ERROR_STOP=1', { input: s, encoding: 'utf8' }).trim()
  const good = 'https://discord.com/api/webhooks/1/abc', site = 'https://ctf.test'
  await fails(a.rpc('admin_set_webhook', { p_url: good, p_site: site }), /admin/); await fails(a.rpc('admin_webhook_active'), /admin/); await fails(a.rpc('admin_test_webhook'), /admin/); await fails(a.rpc('admin_webhook_result', { p_id: 1 }), /admin/); await fails(anon.rpc('admin_webhook_active'))
  for (const u of ['http://169.254.169.254/x', 'https://discord.com.evil.test/api/webhooks/1/a', good + '?x=1']) await fails(admin.rpc('admin_set_webhook', { p_url: u, p_site: site }), /tidak valid/)
  await rpc(admin, 'admin_set_webhook', { p_url: good, p_site: site }); assert.equal(await rpc(admin, 'admin_webhook_active'), true)
  const got = [], srv = createServer((q, r) => { let d = ''; q.on('data', (x) => (d += x)); q.on('end', () => { got.push(d); r.writeHead(204).end() }) }); await new Promise((r) => srv.listen(0, '0.0.0.0', r))
  const gw = execSync("docker inspect supabase_db_sitectf -f '{{range .NetworkSettings.Networks}}{{.Gateway}}{{end}}'", { encoding: 'utf8' }).trim()
  const wait = async (n) => { for (let i = 0; i < 40 && got.length < n; i++) await new Promise((r) => setTimeout(r, 200)); assert.equal(got.length, n); return JSON.parse(got[n - 1]).embeds[0] }
  try {
    sql(`update private.webhook set url = 'http://${gw}:${srv.address().port}/'`)
    const o = { title: 'Kabar', state: 'hidden', description: 'isi-rahasia', flags: [{ value: 'flag{bocor}' }], hints: [{ content: 'hint-bocor', cost: 1 }] }, id = await save(o)
    await save({ title: 'Nanti', release_at: new Date(Date.now() + 3600e3).toISOString() })
    ok(await admin.from('challenges').update({ state: 'visible' }).eq('id', id)); let e = await wait(1); assert.equal(e.author.name, 'Challenge baru'); const ping = JSON.parse(got[0]); assert.equal(ping.content, '<@&1494265451772121189>'); assert.deepEqual(ping.allowed_mentions, { parse: [], roles: ['1494265451772121189'] }); assert.match(e.description, /palsu.*Flag asli hanya dari admin/); assert.equal(e.url, `${site}/challenges?id=${id}`)
    const same = { ...o, id, state: 'visible' }; await save(same); await save({ ...same, flags: [{ value: 'flag{bocor2}' }] })
    await save({ ...same, description: 'isi-rahasia-2', initial: 200 }); e = await wait(2); assert.equal(e.author.name, 'Challenge diperbarui'); assert.equal(e.description, 'Yang berubah: deskripsi, nilai')
    await save({ ...same, state: 'hidden' }); await save(same); assert.equal((await wait(3)).author.name, 'Challenge dibuka lagi')
    for (const g of got.slice(1)) assert.equal(JSON.parse(g).content, undefined)
    const t = await rpc(admin, 'admin_test_webhook'); await wait(4); let code = null; for (let i = 0; i < 20 && code === null; i++) { await new Promise((r) => setTimeout(r, 200)); code = await rpc(admin, 'admin_webhook_result', { p_id: t }) } assert.equal(code, 204)
    await new Promise((r) => setTimeout(r, 1500)); assert.equal(got.length, 4); assert.ok(!/bocor|isi-rahasia|Nanti/.test(got.join()))
    await wipe(); ok(await root.from('profiles').update({ hidden: true }).eq('id', c.uid)); assert.equal((await submit(c, id, 'flag{bocor}')).status, 'correct'); ok(await root.from('profiles').update({ hidden: false }).eq('id', c.uid)); ok(await root.from('solves').delete().eq('account_id', c.uid))
    const duo = await Promise.all([submit(a, id, 'flag{bocor}'), submit(b, id, 'flag{bocor}')]); assert.ok(duo.every((r) => r.status === 'correct')); e = await wait(5); assert.equal(e.author.name, 'First blood'); assert.match(e.description, /^\*\*(ana|budi)\\_\w+\*\* jadi yang pertama/); assert.equal(JSON.parse(got[4]).content, undefined)
    await submit(c, id, 'flag{bocor}'); await settings({ scoreboard: 'hidden' }); await wipe(); await submit(a, id, 'flag{bocor}'); await settings(base)
    await new Promise((r) => setTimeout(r, 1500)); assert.equal(got.length, 5); assert.ok(!/bocor/.test(got.join()))
    sql("update private.webhook set url = 'bukan-url'"); await wipe(); assert.equal((await submit(a, await save({ title: 'TetapTersimpan' }))).status, 'correct'); await wipe()
  } finally { srv.close(); await rpc(admin, 'admin_set_webhook', { p_url: '', p_site: '' }) }
  assert.equal(await rpc(admin, 'admin_webhook_active'), false); await fails(admin.rpc('admin_test_webhook'), /belum diisi/)
})
await test('riwayat foto: perubahan tercatat, aksi teman tidak mengubah foto, peserta tidak bisa membacanya', async () => {
  const sql = (s) => execSync('docker exec -i supabase_db_sitectf psql -U postgres -qtA -v ON_ERROR_STOP=1', { input: s, encoding: 'utf8' }).trim(), h = () => sql(`select old_url || '>' || new_url || '>' || (changed_by = user_id) from private.avatar_history where user_id = '${v.uid}' order by id`).split('\n').filter(Boolean)
  const set = (u) => rpc(v, 'update_profile', { p_bio: '', p_website: '', p_avatar: u }), U = 'https://img.test/v.png'
  sql(`delete from private.avatar_history where user_id = '${v.uid}'`); await set(''); sql(`delete from private.avatar_history where user_id = '${v.uid}'`)
  await set(U); await set(U); await rpc(a, 'friend_add', { p_user: v.uid }); await rpc(a, 'friend_remove', { p_user: v.uid }); await set(''); assert.deepEqual(h(), [`>${U}>true`, `${U}>>true`])
  for (let i = 0; i < 12; i++) await set(U + i); assert.equal(h().length, 10); await fails(v.schema('private').from('avatar_history').select('*'))
})
await test('flag palsu: pengirim otomatis masuk Wall of Shame, flag asli tetap jalan, nilainya tidak bocor', async () => {
  await wipe(); const id = await save({ title: 'Palsu', flags: [{ value: 'flag{asli}' }, { kind: 'decoy', value: 'flag{Palsu.*}' }] }), only = await save({ title: 'CumaPalsu', flags: [{ kind: 'decoy', value: 'flag{p2}' }] })
  assert.ok(!JSON.stringify(await rpc(a, 'list_challenges')).includes('alsu.*')); assert.equal((await submit(admin, id, 'flag{palsu.*}')).status, 'admin_decoy'); assert.equal((await submit(b, id, 'flag{PalsuXYZ}')).status, 'incorrect')
  assert.equal((await submit(a, id, ' flag{palsu.*} ')).status, 'slop'); const w = await rpc(b, 'wall_of_shame'); assert.deepEqual(w.map((r) => [r.username, r.kind]), [[`ana_${run}`, 'decoy']]); assert.ok(!JSON.stringify(w).includes('alsu.*'))
  assert.equal((await submit(a, only, 'flag{p2}')).status, 'slop'); assert.equal((await rpc(b, 'wall_of_shame'))[0].hits, 2); assert.equal((await submit(a, id, 'flag{asli}')).status, 'correct'); assert.equal((await submit(b, only, 'flag{p2')).status, 'incorrect')
  const st = (await rpc(admin, 'admin_stats')).per_challenge; assert.equal(st.find((x) => x.id === only).no_flag, true); assert.equal(st.find((x) => x.id === id).no_flag, false)
  ok(await admin.from('slop').delete().eq('user_id', a.uid)); await wipe()
})
await test('admin reset password peserta: sesi lama mati, password baru berlaku, admin lain tidak bisa disasar', async () => {
  const email = `reset_${run}@test.local`, r = await user('reset'), login = (password) => mk(env.ANON_KEY).auth.signInWithPassword({ email, password })
  await fails(a.rpc('admin_reset_password', { p_user: r.uid }), /admin/); await fails(anon.rpc('admin_reset_password', { p_user: r.uid })); await fails(admin.rpc('admin_reset_password', { p_user: admin.uid }), /sendiri/)
  ok(await root.from('profiles').update({ role: 'admin' }).eq('id', r.uid)); await fails(admin.rpc('admin_reset_password', { p_user: r.uid }), /peserta/); ok(await root.from('profiles').update({ role: 'player' }).eq('id', r.uid)); assert.ok(!(await login('rahasia123')).error)
  const p = await rpc(admin, 'admin_reset_password', { p_user: r.uid }); assert.match(p, /^[A-Za-z0-9]{16}$/); assert.ok((await login('rahasia123')).error); assert.ok((await r.auth.refreshSession()).error)
  const n = mk(env.ANON_KEY); ok(await n.auth.signInWithPassword({ email, password: p })); ok(await n.auth.updateUser({ password: 'gantilagi1', current_password: p })); assert.ok(!(await login('gantilagi1')).error); await rpc(admin, 'admin_delete_user', { p_user: r.uid })
})
await test('saran teman: teman yang sama di atas, tanpa admin, diri sendiri, atau yang sudah terhubung', async () => {
  ok(await root.from('friendships').delete().not('requester', 'is', null)); ok(await root.from('friendships').insert([{ requester: a.uid, addressee: b.uid, accepted: true }, { requester: c.uid, addressee: b.uid, accepted: true }, { requester: v.uid, addressee: a.uid, accepted: false }]))
  const r = await rpc(a, 'friend_suggestions'), id = r.map((x) => x.id); assert.equal(id[0], c.uid); assert.equal(r[0].mutual, 1); for (const x of [a, b, v, admin]) assert.ok(!id.includes(x.uid)); assert.ok(!JSON.stringify(r).includes('@test'))
  ok(await root.from('profiles').update({ hidden: true }).eq('id', c.uid)); assert.ok(!(await rpc(a, 'friend_suggestions')).some((x) => x.id === c.uid)); ok(await root.from('profiles').update({ hidden: false }).eq('id', c.uid))
  await fails(anon.rpc('friend_suggestions')); ok(await root.from('friendships').delete().not('requester', 'is', null))
})
await test('anti slop: flag jebakan & cap admin langsung masuk Wall of Shame, tidak menahan siapa pun', async () => {
  await wipe(); const id = await save({ title: 'Jebakan' }), bait = async (u) => (await rpc(u, 'challenge_note', { p_challenge: id })).match(/\S*\{[0-9a-f]{20}\}/)[0], wall = async () => (await rpc(b, 'wall_of_shame')).map((r) => [r.username, r.kind, r.hits]).sort()
  const x = await bait(a), y = await bait(b); assert.notEqual(x, y); assert.equal(await rpc(admin, 'challenge_note', { p_challenge: id }), null); await fails(anon.rpc('challenge_note', { p_challenge: id })); assert.equal(await rpc(a, 'challenge_note', { p_challenge: hid }), null)
  assert.equal((await submit(a, id, y)).status, 'incorrect'); assert.deepEqual(await wall(), [])
  assert.equal((await submit(a, id, x)).status, 'slop'); assert.equal((await get(a, id)).attempts, 1); assert.equal((await submit(a, id)).status, 'correct')
  await rpc(b, 'report_bot'); await rpc(b, 'report_bot'); await rpc(admin, 'report_bot')
  await fails(anon.rpc('wall_of_shame')); await fails(a.rpc('admin_mark_slop', { p_user: b.uid }), /admin/); await fails(admin.rpc('admin_mark_slop', { p_user: admin.uid }), /peserta/)
  const s = (await rpc(admin, 'admin_submissions', { p_correct: true })).rows[0]; assert.equal(s.user_id, a.uid); assert.ok(s.player); await rpc(admin, 'admin_mark_slop', { p_user: c.uid })
  assert.deepEqual(await wall(), [[`ana_${run}`, 'bait', 1], [`budi_${run}`, 'bot', 1], [`citra_${run}`, 'manual', 1]]); assert.ok(!/\{[0-9a-f]{20}\}|@test/.test(JSON.stringify(await rpc(b, 'wall_of_shame'))))
  await rpc(c, 'report_bot'); assert.equal((await wall())[2][1], 'manual')
  ok(await a.from('slop').delete().eq('user_id', a.uid)); assert.equal((await wall()).length, 3); ok(await admin.from('slop').delete().in('user_id', [a.uid, b.uid, c.uid])); assert.deepEqual(await wall(), []); await wipe()
})
await test('aktivitas terbaru: butuh login, ikut freeze dan scoreboard tersembunyi, tanpa soal tersembunyi', async () => {
  await wipe(); const id = await save({ title: 'Umpan' }); await submit(a, id); await submit(b, id)
  const r = await rpc(b, 'recent_solves'); assert.deepEqual(r.map((x) => [x.name, x.blood]), [[`budi_${run}`, false], [`ana_${run}`, true]]); await fails(anon.rpc('recent_solves'))
  await settings({ freeze_at: ago(60) }); assert.deepEqual(await rpc(b, 'recent_solves'), []); await settings({ freeze_at: null, scoreboard: 'hidden' }); await fails(b.rpc('recent_solves'), /disembunyikan/); await settings(base)
  ok(await admin.from('challenges').update({ state: 'hidden' }).eq('id', id)); assert.deepEqual(await rpc(b, 'recent_solves'), []); await wipe()
})
await test('mode tim: buat, gabung, penuh, skor bersama, terkunci', async () => {
  await rpc(admin, 'admin_reset_progress'); ok(await admin.from('settings').update({ team_mode: true }).eq('id', 1))
  await fails(a.rpc('submit_flag', { p_challenge: stat, p_flag: 'flag{x}' }), /tim/)
  await rpc(a, 'create_team', { p_name: 'Tim ' + run }); const t = (await rpc(a, 'me')).team
  await rpc(b, 'join_team', { p_code: t.invite_code }); await fails(c.rpc('join_team', { p_code: t.invite_code }), /penuh/)
  await fails(b.rpc('remove_member', { p_user: a.uid }), /kapten/)
  await rpc(a, 'remove_member', { p_user: a.uid }); assert.equal((await rpc(b, 'me')).team.captain_id, b.uid)
  await rpc(a, 'join_team', { p_code: t.invite_code })
  await submit(a, stat); assert.equal((await submit(b, stat)).status, 'already_solved')
  assert.equal((await rpc(b, 'me')).score, 100); assert.equal((await rpc(v, 'get_scoreboard')).rows[0].id, t.id)
  await fails(b.rpc('remove_member', { p_user: b.uid }), /terkunci/)
  await fails(c.rpc('challenge_solvers', { p_challenge: hid }), /tidak tersedia/)
})
await test('audit: kapten diblokir dan prasyarat belum rilis', async () => {
  const soon = await save({ title: 'BelumRilis', release_at: ago(-3600) }), dep = await save({ title: 'Butuh', requires: [soon, stat] })
  assert.ok(!JSON.stringify((await get(c, dep)) ?? {}).includes('BelumRilis'))
  const old = ok(await root.from('teams').insert({ name: 'aud' + run, captain_id: v.uid }).select().single()); ok(await root.from('profiles').update({ team_id: old.id, banned: true }).eq('id', v.uid))
  await fails(v.rpc('remove_member', { p_user: v.uid }), /diblokir/); await fails(v.rpc('rotate_invite'))
  ok(await root.from('profiles').update({ team_id: null, banned: false }).eq('id', v.uid)); ok(await root.from('teams').delete().eq('id', old.id))
})
await test('papan skor tersembunyi & pendaftaran ditutup', async () => {
  await fails(anon.rpc('get_account', { p_id: a.uid })); await fails(anon.rpc('get_scoreboard')); await rpc(c, 'get_scoreboard')
  await settings({ scoreboard: 'hidden' }); await fails(c.rpc('get_scoreboard'), /disembunyikan/); await rpc(admin, 'get_scoreboard')
  await settings({ registration_open: false, scoreboard: 'users' })
  await fails(mk(env.ANON_KEY).auth.signUp({ email: `z${run}@test.local`, password: 'rahasia123', options: { data: { username: 'z' + run } } }))
})
await test('hapus user membersihkan datanya', async () => {
  await rpc(admin, 'admin_delete_user', { p_user: c.uid }); assert.equal((await rpc(admin, 'admin_users', { p_search: 'citra_' + run })).total, 0)
})

// bersih-bersih
await settings(base); await wipe(); await settings({ team_mode: false, max_team_size: 4 })
ok(await root.from('challenges').delete().like('title', `% ${run}`)); ok(await root.from('teams').delete().like('name', `%${run}`))
for (const u of [admin, a, b, v]) await root.auth.admin.deleteUser(u.uid)
console.log(`\n${passed} tes lulus${process.exitCode ? ', ADA YANG GAGAL' : ''}`)
