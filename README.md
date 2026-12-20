# WasteLog

A free, open-source bio-medical waste register for Indian hospitals and clinics.

WasteLog is a record-keeping aid. Check any report against your own state
pollution control board's current Form IV.

Status: in development. Daily logging, pick-ups, incidents, training, the
dashboard, the Form IV annual report, CSV export, the audit log and backups
work. The landing page, demo mode and offline app are not built yet.

## Run

```
docker compose up -d --build
```

Open http://localhost:3010 and create your hospital and first admin.
Health check: http://localhost:3010/api/health

To print QR stickers that phones can open, set `APP_URL` in `.env` to this
computer's network address, for example `http://192.168.1.10:3010`.

### Demo data

Only for trying the app out, on an empty database, never on a real register
(waste entries cannot be deleted):

```
docker compose exec app npx prisma db seed
```

## Backups

Set `BACKUP_PASSPHRASE` in `.env` and run `docker compose up -d`. An encrypted
copy of the database is then written to the `backups` folder every night and
kept for 14 days. Without a passphrase no backup is made. Keep the passphrase,
and a copy of the backups, somewhere other than this computer.

Back up now:

```
docker compose run --rm backup /scripts/backup.sh now
```

Restore on a new computer (or after `docker compose down -v`), into an empty
database. Put the file in `backups` and set the same passphrase first:

```
docker compose up -d db
docker compose run --rm backup /scripts/restore.sh <file name>
docker compose up -d
```

## Develop

```
cp .env.example .env
npm install
docker compose up -d db
npm run db:migrate
npm run dev          # needs AUTH_SECRET set in .env
```

Stop the `app` container first, since both use port 3010. Tests: `npm test`.
