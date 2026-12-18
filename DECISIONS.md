# Decisions

Points the spec left open, and what was chosen.

## Phase 1

- **Database-level append-only.** A Postgres trigger rejects UPDATE and DELETE on
  `waste_entries`. An entry can be corrected once; a later fix corrects the
  correction. A correction may set 0 g to cancel a mistaken entry.
- **`created_at` on entries.** Added beside `at` so the time a record was saved is
  kept separately from the time of weighing.
- **`/api/health` is public.** It is the one API route without a role check,
  because Docker calls it without a session. It reports up or down only.
- **No backup service yet.** The spec puts backups in Phase 5, so Compose has
  `app` and `db` only.
- **Migrations run when the app container starts.** `docker compose up -d` is
  enough on a new install.
- **Database port 5450, this PC only.** Other local projects use 5432 to 5441.
- **Seed is demo data only.** It does nothing if a hospital already exists. Do
  not run it on a register meant for real records: its entries cannot be deleted.
- **Demo pick-ups.** The spec asks for 24 in a year, so each demo pick-up collects
  about half a month of waste. This is far longer than the 48 hour storage limit
  and is to be revisited when the storage log is built (Phase 3).
- **Collected and logged categories.** Demo pick-ups carry yellow, red, white and
  blue. General solid waste is not collected by the CBWTF.
- **Language choice** is kept in a `locale` cookie, with no `/hi` URL prefix. The
  toggle arrives with the login screen.
- **Versions.** Prisma 6 and TypeScript 5: newer majors exist, but these work with
  Next.js 15 without extra setup.
- **Auth.js and Playwright** are installed in the phases that first use them.
