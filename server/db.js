import pg from 'pg';

// Datums blijven tekst ('2026-12-22'), anders schuiven ze door tijdzones
pg.types.setTypeParser(pg.types.builtins.DATE, v => v);

const schema = `
CREATE TABLE IF NOT EXISTS days (
  day date PRIMARY KEY,
  good text NOT NULL DEFAULT '',
  trait text NOT NULL DEFAULT '',
  dumped boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS thoughts (
  day date NOT NULL REFERENCES days(day) ON DELETE CASCADE,
  position int NOT NULL,
  text text NOT NULL,
  PRIMARY KEY (day, position)
);
CREATE TABLE IF NOT EXISTS steps (
  day date NOT NULL REFERENCES days(day) ON DELETE CASCADE,
  position int NOT NULL,
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  PRIMARY KEY (day, position)
);
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY,
  list text NOT NULL CHECK (list IN ('Kopen', 'Doen')),
  text text NOT NULL,
  done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint text PRIMARY KEY,
  subscription jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value text NOT NULL
);
INSERT INTO settings (key, value) VALUES ('reminder_time', '21:00') ON CONFLICT DO NOTHING;
`;

export async function openDb(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5 });
  pool.on('error', err => console.error('Databaseverbinding:', err.message));
  // De database kan bij het opstarten net iets later klaar zijn dan de app
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(schema);
      return pool;
    } catch (err) {
      if (attempt === 10 || !/ECONN|ENOTFOUND|EAI_AGAIN|starting up|timeout/i.test(`${err.code} ${err.message}`)) throw err;
      await new Promise(r => setTimeout(r, 2000));
    }
  }
}

export async function readState(db) {
  const [days, thoughts, steps, items] = await Promise.all([
    db.query('SELECT day, good, trait, dumped FROM days ORDER BY day'),
    db.query('SELECT day, text FROM thoughts ORDER BY day, position'),
    db.query('SELECT day, text, done FROM steps ORDER BY day, position'),
    db.query('SELECT id, list, text, done FROM items ORDER BY created_at DESC, id'),
  ]);
  const byDay = {};
  for (const { day, ...rest } of days.rows) byDay[day] = { ...rest, loose: [], steps: [] };
  for (const t of thoughts.rows) byDay[t.day]?.loose.push(t.text);
  for (const s of steps.rows) byDay[s.day]?.steps.push({ t: s.text, d: s.done });
  return { days: byDay, items: items.rows };
}

export async function saveDay(db, day, d) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO days (day, good, trait, dumped) VALUES ($1, $2, $3, $4)
       ON CONFLICT (day) DO UPDATE SET good = $2, trait = $3, dumped = $4, updated_at = now()`,
      [day, d.good, d.trait, d.dumped]);
    await client.query('DELETE FROM thoughts WHERE day = $1', [day]);
    await client.query('DELETE FROM steps WHERE day = $1', [day]);
    await client.query(
      `INSERT INTO thoughts (day, position, text)
       SELECT $1, n, t FROM unnest($2::text[]) WITH ORDINALITY AS x(t, n)`,
      [day, d.loose]);
    await client.query(
      `INSERT INTO steps (day, position, text, done)
       SELECT $1, n, t, done FROM unnest($2::text[], $3::boolean[]) WITH ORDINALITY AS x(t, done, n)`,
      [day, d.steps.map(s => s.t), d.steps.map(s => s.d)]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export const saveItem = (db, id, { list, text, done }) => db.query(
  `INSERT INTO items (id, list, text, done) VALUES ($1, $2, $3, $4)
   ON CONFLICT (id) DO UPDATE SET list = $2, text = $3, done = $4`,
  [id, list, text, done]);

export const getSetting = async (db, key) =>
  (await db.query('SELECT value FROM settings WHERE key = $1', [key])).rows[0]?.value;

export const setSetting = (db, key, value) => db.query(
  'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = $2',
  [key, value]);
