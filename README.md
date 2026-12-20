# WasteLog

A free, open-source bio-medical waste register for Indian hospitals and clinics.

WasteLog is a record-keeping aid. Check any report against your own state
pollution control board's current Form IV.

Status: in development. Sign-in, setup, wards with QR stickers, daily entry,
shift sign-off, corrections, the storage log, pick-up manifests, incidents and
the training log work. Dashboards and reports are not built yet.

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

## Develop

```
cp .env.example .env
npm install
docker compose up -d db
npm run db:migrate
npm run dev          # needs AUTH_SECRET set in .env
```

Stop the `app` container first, since both use port 3010. Tests: `npm test`.
