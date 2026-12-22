import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const COOKIE = 'steps_session';
const DAYS = 180;
const hash = v => createHash('sha256').update(v).digest('hex');
const token = req => req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);

export function createAuth(db, password, secure) {
  const wanted = Buffer.from(hash(password));
  const cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/' };
  // Na 10 foute pogingen is inloggen vanaf dat adres een kwartier dicht
  const failures = new Map();

  return {
    async login(req, res) {
      const now = Date.now();
      for (const [ip, f] of failures) if (f.until < now) failures.delete(ip);
      const f = failures.get(req.ip) ?? { count: 0, until: now + 15 * 60_000 };
      if (f.count >= 10) return res.status(429).json({ error: 'Te vaak geprobeerd. Probeer het over een kwartier opnieuw.' });
      const given = req.body?.password;
      if (typeof given !== 'string' || !timingSafeEqual(Buffer.from(hash(given)), wanted)) {
        f.count++;
        failures.set(req.ip, f);
        return res.status(401).json({ error: 'Dat wachtwoord klopt niet.' });
      }
      failures.delete(req.ip);
      const value = randomBytes(32).toString('base64url');
      await db.query('DELETE FROM sessions WHERE expires_at < now()');
      await db.query(`INSERT INTO sessions (token_hash, expires_at) VALUES ($1, now() + $2 * interval '1 day')`, [hash(value + password), DAYS]);
      res.cookie(COOKIE, value, { ...cookie, maxAge: DAYS * 864e5 }).json({ ok: true });
    },
    async logout(req, res) {
      await db.query('DELETE FROM sessions WHERE token_hash = $1', [hash(token(req) + password)]);
      res.clearCookie(COOKIE, cookie).json({ ok: true });
    },
    // Het wachtwoord zit in de hash, dus een nieuw wachtwoord logt alle apparaten uit
    async require(req, res, next) {
      const value = token(req);
      const found = value && (await db.query('SELECT 1 FROM sessions WHERE token_hash = $1 AND expires_at > now()', [hash(value + password)])).rowCount;
      if (!found) return res.status(401).json({ error: 'Log eerst in.' });
      next();
    },
  };
}
