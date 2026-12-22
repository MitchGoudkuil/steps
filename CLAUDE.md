# Steps

Personal evening app for one user: empty your head, keep a positivity diary, pick steps for tomorrow. Runs on the owner's iPhone as a home screen web app. Setup and Railway deployment are in `README.md`.

## Commands

- Start app and database: `docker compose up --build -d` (needs `.env` with `APP_PASSWORD`), then http://localhost:3000
- Logs: `docker compose logs app`
- Create the test database once, with the containers running: `docker compose exec db createdb -U steps steps_test`
- Tests: `npm ci`, then `TEST_DATABASE_URL=postgres://steps:steps@localhost:5432/steps_test npm test`. The tests wipe that database, so never point them at `steps`.

## Layout

- `server/app.js`: routes and input checks. `db.js`: schema and queries. `auth.js`: password login and sessions. `push.js`: evening reminder.
- `public/app.js`: all screens (`views`) and actions (`acts`). `store.js`: saving, retrying and offline storage. `push.js`: notifications on the device. `scenes.js`: SVG illustrations. `sw.js`: service worker.
- There is no build step and no framework. Keep it that way unless the owner asks.

## Rules

- All text the user sees is Dutch: warm, plain and short. No streaks, red crosses or guilt. Skipping a day is fine, and one step is always enough.
- Everything written before 04:00 belongs to the previous evening (`today()` in `public/app.js`).
- The Ochtend screen shows the steps saved on the day before.
- Evening screens are dark, the morning screen is light. Lijsten and Kalender keep the last mode.
- Put user text through `esc()` before it goes into HTML.
- Never log what the user wrote, and never put it in a notification.
- The schema in `db.js` runs at every start. Change it only in ways that keep existing data, such as `ADD COLUMN IF NOT EXISTS`.
- When you add a file to `public/`, add it to `SHELL` in `sw.js` and raise the `CACHE` version.
- Check layout changes at 360 and 390 px wide, in both dark and light.
- Never run `docker compose down -v`: it deletes the database.
