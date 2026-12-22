import { openDb } from './db.js';
import { createPush } from './push.js';
import { createApp } from './app.js';

const { DATABASE_URL, APP_PASSWORD, PORT = 3000, RAILWAY_PUBLIC_DOMAIN, APP_URL } = process.env;
if (!DATABASE_URL) throw new Error('DATABASE_URL ontbreekt.');
if (!APP_PASSWORD || APP_PASSWORD.length < 12) throw new Error('APP_PASSWORD ontbreekt of is korter dan 12 tekens.');

const secure = process.env.NODE_ENV === 'production' || !!RAILWAY_PUBLIC_DOMAIN;
const url = APP_URL || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}` : 'https://example.com');

const db = await openDb(DATABASE_URL);
const push = await createPush(db, url);
const server = createApp({ db, push, password: APP_PASSWORD, secure }).listen(PORT, () => console.log(`Steps draait op poort ${PORT}`));

const timer = setInterval(() => push.remind().catch(err => console.error('Avondmelding:', err.message)), 30_000);

for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => {
  clearInterval(timer);
  server.close(() => db.end().then(() => process.exit(0)));
  server.closeIdleConnections();
});
