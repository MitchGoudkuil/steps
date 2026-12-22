import * as webpush from 'web-push';
import { getSetting, setSetting } from './db.js';

const dutch = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam', dateStyle: 'short', timeStyle: 'short' });
/** Nederlandse datum en tijd, ook bij zomer- en wintertijd: ['2026-12-22', '21:00'] */
export const dutchNow = (date = new Date()) => dutch.format(date).split(' ');
const minutes = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

export async function createPush(db, subject, send = webpush.sendNotification) {
  let publicKey = await getSetting(db, 'vapid_public');
  let privateKey = await getSetting(db, 'vapid_private');
  if (!publicKey || !privateKey) {
    ({ publicKey, privateKey } = webpush.generateVAPIDKeys());
    await setSetting(db, 'vapid_public', publicKey);
    await setSetting(db, 'vapid_private', privateKey);
  }

  async function notify(message) {
    const { rows } = await db.query('SELECT endpoint, subscription FROM push_subscriptions');
    let sent = 0;
    for (const { endpoint, subscription } of rows) {
      try {
        await send(subscription, JSON.stringify(message), { vapidDetails: { subject, publicKey, privateKey }, TTL: 2 * 3600, timeout: 10_000 });
        sent++;
      } catch (err) {
        // 404 en 410 betekenen dat dit apparaat geen meldingen meer wil
        if (err.statusCode === 404 || err.statusCode === 410) await db.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [endpoint]);
        else console.error('Melding niet verstuurd:', err.statusCode ?? err.message);
      }
    }
    return sent;
  }

  /** Verstuurt de avondmelding hooguit één keer per dag, tot twee uur na de gekozen tijd. */
  async function remind(date) {
    const [day, time] = dutchNow(date);
    const late = minutes(time) - minutes(await getSetting(db, 'reminder_time'));
    if (late < 0 || late > 120) return 0;
    const claimed = await db.query(
      `INSERT INTO settings (key, value) VALUES ('last_reminder', $1)
       ON CONFLICT (key) DO UPDATE SET value = $1 WHERE settings.value <> $1`, [day]);
    if (!claimed.rowCount) return 0;
    const filled = await db.query(
      `SELECT 1 FROM days d WHERE day = $1 AND dumped AND good <> '' AND EXISTS (SELECT 1 FROM steps s WHERE s.day = d.day)`, [day]);
    if (filled.rowCount) return 0;
    return notify({ title: 'Even je hoofd leegmaken?', body: 'Tik om te beginnen. Een paar minuten is genoeg.' });
  }

  return { publicKey, notify, remind };
}
