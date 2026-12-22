// Draait tegen een lege testdatabase: TEST_DATABASE_URL=postgres://... npm test
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { openDb } from '../server/db.js';
import { createPush, dutchNow } from '../server/push.js';
import { createApp } from '../server/app.js';

const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.includes('test')) throw new Error('Zet TEST_DATABASE_URL op een database met "test" in de naam. Alle gegevens daarin worden gewist.');
const password = 'een-lang-wachtwoord';
let db, server, base, push, sent, fail;

const call = (method, path, body, cookie, headers = {}) => fetch(base + path, {
  method, headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(cookie && { cookie }), ...headers },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const login = async () => (await call('POST', '/api/login', { password })).headers.get('set-cookie').split(';')[0];
const day = extra => ({ good: '', trait: '', dumped: false, loose: [], steps: [], ...extra });
const device = { endpoint: 'https://push.example/abc', keys: { p256dh: 'p', auth: 'a' } };

before(async () => { db = await openDb(url); });
beforeEach(async () => {
  await db.query(`TRUNCATE days, items, sessions, push_subscriptions, settings CASCADE; INSERT INTO settings VALUES ('reminder_time', '21:00')`);
  sent = []; fail = null;
  push = await createPush(db, 'https://example.com', async (sub, payload) => { if (fail) throw Object.assign(new Error('x'), { statusCode: fail }); sent.push(JSON.parse(payload)); });
  server?.close();
  server = createApp({ db, push, password, secure: false }).listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(async () => { server.close(); server.closeAllConnections(); await db.end(); });

test('zonder inloggen is alles dicht', async () => {
  for (const [m, p] of [['GET', '/api/state'], ['GET', '/api/export'], ['PUT', '/api/days/2026-12-22'], ['POST', '/api/push/test'], ['GET', '/api/state/']]) {
    assert.equal((await call(m, p, m === 'GET' ? undefined : day())).status, 401, `${m} ${p}`);
  }
  assert.equal((await call('GET', '/api/state', undefined, 'steps_session=nep')).status, 401);
});

test('na tien foute wachtwoorden gaat inloggen op slot', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/api/login', { password: 'fout' })).status, 401);
  assert.equal((await call('POST', '/api/login', { password })).status, 429);
});

test('uitloggen maakt de sessie ongeldig', async () => {
  const c = await login();
  assert.equal((await call('GET', '/api/state', undefined, c)).status, 200);
  await call('POST', '/api/logout', undefined, c);
  assert.equal((await call('GET', '/api/state', undefined, c)).status, 401);
});

test('een andere website kan niets wijzigen', async () => {
  const c = await login();
  assert.equal((await call('PUT', '/api/days/2026-12-22', day(), c, { origin: 'https://kwaad.example' })).status, 403);
  assert.equal((await call('PUT', '/api/days/2026-12-22', day(), c, { origin: base })).status, 200);
});

test('een dag en lijsten komen precies zo terug', async () => {
  const c = await login(), d = day({ good: `Wandelen 'in' de zon ☀️\nen "meer"`, trait: 'rustig', dumped: true, loose: ['a', 'b'], steps: [{ t: 'één', d: true }, { t: 'twee', d: false }] });
  const id = randomUUID();
  await call('PUT', '/api/days/2026-12-22', day({ loose: ['oud', 'ouder', 'oudst'] }), c);
  assert.equal((await call('PUT', '/api/days/2026-12-22', d, c)).status, 200);
  await call('PUT', `/api/items/${id}`, { list: 'Kopen', text: 'Lamp', done: false }, c);
  await call('PUT', `/api/items/${id}`, { list: 'Kopen', text: 'Lamp', done: true }, c);
  const state = await (await call('GET', '/api/state', undefined, c)).json();
  assert.deepEqual(state.days, { '2026-12-22': d });
  assert.deepEqual(state.items, [{ id, list: 'Kopen', text: 'Lamp', done: true }]);
  assert.ok(!('vapid_private' in state));
  const text = await (await call('GET', '/api/export', undefined, c)).text();
  assert.match(text, /dinsdag 22 december 2026[^]*rustig[^]*één \(gedaan\)[^]*- Lamp \(gedaan\)/);
  await call('DELETE', `/api/items/${id}`, undefined, c);
  assert.equal((await db.query('SELECT 1 FROM items')).rowCount, 0);
});

test('ongeldige invoer wordt geweigerd', async () => {
  const c = await login();
  for (const [p, b] of [['/api/days/2026-02-31', day()], ['/api/days/2026-12-22', { good: 1 }], ['/api/days/2026-12-22', day({ steps: [null] })],
    ['/api/items/1', { list: 'Kopen', text: 'x', done: false }], [`/api/items/${randomUUID()}`, { list: 'Anders', text: 'x', done: false }], ['/api/reminder', { time: '25:00' }]]) {
    assert.equal((await call('PUT', p, b, c)).status, 400, p);
  }
  assert.equal((await call('POST', '/api/push', { ...device, endpoint: 'http://intern' }, c)).status, 400);
});

test('de tijd volgt zomer- en wintertijd', () => {
  assert.deepEqual(dutchNow(new Date('2026-12-22T20:00:00Z')), ['2026-12-22', '21:00']);
  assert.deepEqual(dutchNow(new Date('2026-07-01T19:00:00Z')), ['2026-07-01', '21:00']);
  assert.deepEqual(dutchNow(new Date('2026-12-22T23:30:00Z')), ['2026-12-23', '00:30']);
});

test('de avondmelding komt één keer per dag, op tijd', async () => {
  await call('POST', '/api/push', device, await login());
  assert.equal(await push.remind(new Date('2026-12-22T19:59:00Z')), 0);
  const both = await Promise.all([push.remind(new Date('2026-12-22T20:00:00Z')), push.remind(new Date('2026-12-22T20:00:00Z'))]);
  assert.equal(both[0] + both[1], 1);
  assert.equal(await push.remind(new Date('2026-12-22T20:01:00Z')), 0);
  assert.equal(await push.remind(new Date('2026-12-23T22:30:00Z')), 0, 'meer dan twee uur te laat');
  assert.equal(await push.remind(new Date('2026-12-24T20:10:00Z')), 1);
  assert.equal(sent.length, 2);
});

test('geen melding als alles al is ingevuld', async () => {
  const c = await login();
  await call('POST', '/api/push', device, c);
  await call('PUT', '/api/days/2026-12-22', day({ good: 'x', dumped: true, steps: [{ t: 'y', d: false }] }), c);
  assert.equal(await push.remind(new Date('2026-12-22T20:00:00Z')), 0);
  assert.equal(sent.length, 0);
});

test('een verlopen apparaat wordt opgeruimd', async () => {
  await call('POST', '/api/push', device, await login());
  fail = 410;
  assert.equal(await push.notify({ title: 'x' }), 0);
  assert.equal((await db.query('SELECT 1 FROM push_subscriptions')).rowCount, 0);
});
