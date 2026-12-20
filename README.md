# WasteLog

A free, open-source bio-medical waste register for Indian hospitals and clinics.

WasteLog is a record-keeping aid. Check any report against your own state
pollution control board's current Form IV.

**Live demo (invented data, resets nightly):** https://wastelog-chi.vercel.app

Status: in development. Not yet tried in a real hospital.

## What it does

- Quick entry on a phone: scan a ward's QR sticker, tap the bag colour, type the
  weight.
- Shift sign-off, storage log, pick-up manifests with the difference from what
  was logged.
- Incident and training logs.
- Dashboard, and an annual report laid out like Form IV with CSV export.
- Roles (admin, BMW officer, ward staff), checked on the server.
- Records are never edited or deleted: a correction is a new record with a reason.
- Hindi and English. Runs on your own computer. No patient data.

## Run

```
cp .env.example .env    # set the passwords first
docker compose up -d --build
```

Open http://localhost:3010 and create your hospital and first admin.
Health check: http://localhost:3010/api/health

Installing for real use, backups, restore and updates are in the
[administrator's guide](ADMIN_GUIDE.md).

### Demo data

Only for trying the app out, on an empty database, never on a real register
(waste entries cannot be deleted):

```
docker compose exec app npx prisma db seed
```

It creates a 120-bed hospital with 8 wards and 12 months of records. Sign in with
phone 9000000001 (admin), 9000000002 (officer) or 9000000003 (ward staff) and
the password `wastelog-demo` (or your `SEED_PASSWORD`).

### Public demo settings

| Variable | Value |
|---|---|
| `DATABASE_URL` | A PostgreSQL 16 database used only for the demo |
| `AUTH_SECRET` | 32 random bytes |
| `DEMO_MODE` | `true` (shows the demo banner and locks account changes) |
| `CRON_SECRET` | At least 16 random characters; lets the nightly reset run |
| `REPO_URL` | Address of the public repository |

The demo resets itself every night at about 02:00 India time (`vercel.json`): it
**empties the database** and loads the invented hospital again. It refuses to run
unless `DEMO_MODE=true` and the database is empty or holds that hospital.

## Develop

```
cp .env.example .env
npm install
docker compose up -d db
npm run db:migrate
npm run dev          # needs AUTH_SECRET set in .env
```

Stop the `app` container first, since both use port 3010.

## Test

```
npm run typecheck
npm test
```

Browser tests (Playwright) run against a throwaway copy of the app on port 3110
with an empty database. Your own data is not touched.

```
npx playwright install chromium    # once
npm run e2e:up
npm run test:e2e
npm run e2e:down
```

The tests set up the hospital themselves, so run `e2e:down` and `e2e:up` again
before another run. To use an installed Edge or Chrome instead of downloading
Chromium, set `PW_CHANNEL=msedge` or `PW_CHANNEL=chrome`.

GitHub Actions ([ci.yml](.github/workflows/ci.yml)) runs the type check, tests,
build, browser tests, demo seed and a Docker Compose start on every push.

Decisions made where the spec was unclear, and known issues, are in
[DECISIONS.md](DECISIONS.md).

## Licence

[MIT](LICENSE)
