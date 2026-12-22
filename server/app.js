import express from 'express';
import { fileURLToPath } from 'node:url';
import { createAuth } from './auth.js';
import { getSetting, readState, saveDay, saveItem, setSetting } from './db.js';
import { dutchNow } from './push.js';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isText = (v, max, empty = false) => typeof v === 'string' && v.length <= max && !v.includes('\0') && (empty || v.trim() !== '');
const isDay = v => /^20\d\d-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const isDayBody = b => !!b && isText(b.good, 5000, true) && isText(b.trait, 500, true) && typeof b.dumped === 'boolean'
  && Array.isArray(b.loose) && b.loose.length <= 500 && b.loose.every(t => isText(t, 2000))
  && Array.isArray(b.steps) && b.steps.length <= 100 && b.steps.every(s => !!s && isText(s.t, 2000) && typeof s.d === 'boolean');
const isItem = b => !!b && ['Kopen', 'Doen'].includes(b.list) && isText(b.text, 2000) && typeof b.done === 'boolean';
const isHttps = v => { try { return new URL(v).protocol === 'https:'; } catch { return false; } };

const bad = res => res.status(400).json({ error: 'Dit kan de app niet opslaan.' });

function asText({ days, items }) {
  const out = ['Steps, al je teksten', ''];
  for (const [day, d] of Object.entries(days).reverse()) {
    out.push(new Date(day).toLocaleDateString('nl-NL', { timeZone: 'UTC', dateStyle: 'full' }));
    if (d.good) out.push(`Goed moment: ${d.good}`);
    if (d.trait) out.push(`Eigenschap: ${d.trait}`);
    for (const t of d.loose) out.push(`Van je af geschreven: ${t}`);
    for (const s of d.steps) out.push(`Stap voor de dag erna: ${s.t}${s.d ? ' (gedaan)' : ''}`);
    out.push('');
  }
  for (const list of ['Kopen', 'Doen']) {
    out.push(list, ...items.filter(i => i.list === list).map(i => `- ${i.text}${i.done ? ' (gedaan)' : ''}`), '');
  }
  return out.join('\n');
}

export function createApp({ db, push, password, secure }) {
  const app = express();
  const auth = createAuth(db, password, secure);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      ...(secure && { 'Strict-Transport-Security': 'max-age=31536000' }),
    });
    next();
  });

  app.get('/health', async (req, res) => { await db.query('SELECT 1'); res.json({ ok: true }); });

  const api = express.Router();
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    // Alleen de app zelf mag iets wijzigen, geen andere website
    const origin = req.get('origin');
    if (req.method !== 'GET' && origin && URL.parse(origin)?.host !== req.get('host')) return res.status(403).json({ error: 'Niet toegestaan.' });
    next();
  });
  api.use(express.json({ limit: '2mb' }));
  api.post('/login', auth.login);
  api.use(auth.require);
  api.post('/logout', auth.logout);

  api.get('/state', async (req, res) => {
    res.json({ ...await readState(db), reminder: await getSetting(db, 'reminder_time'), pushKey: push.publicKey });
  });
  api.put('/days/:day', async (req, res) => {
    if (!isDay(req.params.day) || !isDayBody(req.body)) return bad(res);
    await saveDay(db, req.params.day, req.body);
    res.json({ ok: true });
  });
  api.put('/items/:id', async (req, res) => {
    if (!UUID.test(req.params.id) || !isItem(req.body)) return bad(res);
    await saveItem(db, req.params.id, req.body);
    res.json({ ok: true });
  });
  api.delete('/items/:id', async (req, res) => {
    if (!UUID.test(req.params.id)) return bad(res);
    await db.query('DELETE FROM items WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  });
  api.put('/reminder', async (req, res) => {
    const time = req.body?.time;
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return bad(res);
    await setSetting(db, 'reminder_time', time);
    res.json({ ok: true });
  });
  api.post('/push', async (req, res) => {
    const s = req.body;
    if (!s || !isText(s.endpoint, 2000) || !isHttps(s.endpoint) || !isText(s.keys?.p256dh, 200) || !isText(s.keys?.auth, 100)) return bad(res);
    await db.query(
      'INSERT INTO push_subscriptions (endpoint, subscription) VALUES ($1, $2) ON CONFLICT (endpoint) DO UPDATE SET subscription = $2',
      [s.endpoint, { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }]);
    res.json({ ok: true });
  });
  api.delete('/push', async (req, res) => {
    await db.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [String(req.body?.endpoint)]);
    res.json({ ok: true });
  });
  api.post('/push/test', async (req, res) => {
    res.json({ sent: await push.notify({ title: 'Dit is een testmelding', body: 'Zo ziet je avondmelding eruit.' }) });
  });
  api.get('/export', async (req, res) => {
    res.attachment(`steps-${dutchNow()[0]}.txt`).type('text/plain; charset=utf-8').send(asText(await readState(db)));
  });
  api.use((req, res) => res.status(404).json({ error: 'Niet gevonden.' }));
  app.use('/api', api);

  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url)), {
    setHeaders: (res, path) => res.set('Cache-Control', path.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : 'no-cache'),
  }));

  app.use((err, req, res, next) => {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    // Alleen de fout loggen, nooit wat er is geschreven
    if (status === 500) console.error(req.method, req.path, err.code ?? '', err.message);
    if (res.headersSent) return next(err);
    res.status(status).json({ error: status === 500 ? 'Er ging iets mis op de server.' : 'Dit kan de app niet verwerken.' });
  });
  return app;
}
