# Steps

Een persoonlijke webapp: 's avonds je hoofd leegmaken, je dagboek invullen en stappen voor morgen kiezen. 's Ochtends zie je waar je mee begint.

- **Server:** Node.js met Express, in `server/`
- **App:** gewone HTML, CSS en JavaScript zonder bouwstap, in `public/`
- **Database:** PostgreSQL. De tabellen worden bij de eerste start vanzelf gemaakt.

## Starten op je Mac

Je hebt [Docker Desktop](https://www.docker.com/products/docker-desktop/) nodig.

1. Kopieer `.env.example` naar `.env` en vul bij `APP_PASSWORD` een eigen wachtwoord van minstens 12 tekens in.
2. Start alles met `docker compose up --build`.
3. Open http://localhost:3000 en log in.

Stoppen doe je met `docker compose down`. Je teksten blijven bewaard. Let op: met `docker compose down -v` wis je ook de database.

## Op Railway zetten

1. Maak een project en voeg een **PostgreSQL**-database toe. Kies voor beide services de regio Amsterdam (EU West).
2. Voeg een service toe vanuit de GitHub-repository. Railway gebruikt de `Dockerfile` vanzelf.
3. Zet bij de app-service deze variabelen:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `APP_PASSWORD` = een eigen lang wachtwoord
4. Maak bij Settings, Networking een openbaar domein aan en start de app opnieuw.
5. Laat Serverless uit. Anders valt de app in slaap en komt de avondmelding niet.
6. Zet bij de database, onder Backups, dagelijkse back-ups aan als je abonnement dat toelaat.

## Op je iPhone

1. Open het adres in Safari, tik op Deel en dan op Zet op beginscherm.
2. Open Steps vanaf je homescreen en log in.
3. Tik op Meldingen aanzetten. Bij Instellingen in de app kun je een testmelding sturen. Hiervoor is iOS 16.4 of nieuwer nodig.

## Zelf in de database kijken

| Tabel | Inhoud |
| --- | --- |
| `days` | Per dag je goede moment (`good`) en eigenschap (`trait`) |
| `thoughts` | Wat je van je af schreef en niet op een lijst zette |
| `steps` | De stappen die je die avond koos voor de dag erna |
| `items` | Je lijsten Kopen en Doen |
| `sessions`, `push_subscriptions`, `settings` | Inloggen, meldingen en instellingen. Deze heb je normaal niet nodig. |

Op je Mac: `docker compose exec db psql -U steps`

## Goed om te weten

- Wat je tot 04:00 invult, telt bij de avond ervoor.
- De melding komt hooguit één keer per dag, en niet als je alles al hebt ingevuld.
- Verander je `APP_PASSWORD`, dan worden alle apparaten uitgelogd.
- Zonder internet blijft wat je typt op je telefoon staan tot het is opgeslagen.

## Testen

`TEST_DATABASE_URL=postgres://... npm test`, met een lege database die `test` in de naam heeft.
