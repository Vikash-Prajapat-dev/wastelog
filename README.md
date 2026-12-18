# WasteLog

A free, open-source bio-medical waste register for Indian hospitals and clinics.

WasteLog is a record-keeping aid. Check any report against your own state
pollution control board's current Form IV.

Status: in development. Phase 1 (scaffold, database, demo data) is done. There is
no sign-in or data entry yet.

## Run

```
docker compose up -d --build
docker compose exec app npx prisma db seed   # demo data only
```

Open http://localhost:3010. Health check: http://localhost:3010/api/health

## Develop

```
cp .env.example .env
npm install
docker compose up -d db
npm run db:migrate
npm run dev
```

Stop the `app` container first, since both use port 3010. Tests: `npm test`.
