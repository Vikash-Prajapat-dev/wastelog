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

## Phase 2

- **First-run setup screen** (agreed with the owner). A real hospital creates its
  profile and first admin at `/setup`; the seed is for demos only. The screen is
  open to anyone on the network until it is completed, so do it right after
  install. It is off when `DEMO_MODE=true`.
- **One hospital per installation**, enforced by a unique index.
- **Session signing key.** If `AUTH_SECRET` is empty, the app container creates one
  on first start and keeps it in the `app-data` volume.
- **Cookies are `Secure` only over HTTPS.** A hospital LAN install runs on plain
  HTTP, where a `Secure` cookie would stop sign-in. Use HTTPS if the network is
  shared with the public.
- **Sessions last 12 hours.** Role, active flag and password reset are checked
  against the database on every request.
- **Failed sign-ins:** 5 per phone number locks that number for 15 minutes. The
  count is in memory and clears on restart. Sign-in goes through Auth.js, which
  reports this to the form as an error code, not as HTTP 429.
- **Passwords:** 8 characters or more, at most 72 bytes. Only an admin can change
  them, from the Users screen.
- **Categories** cannot be added or deleted, only relabelled, recoloured or
  switched off, so there is no `POST /api/admin/categories`.
- **Wards and users are deactivated, never deleted**, so old records keep their names.
- **Admin changes are written to the audit log** now; the viewer comes in Phase 5.
- **Auth.js v5 is still a beta release.** It is the version made for the App Router.

## Phase 3

- **Shifts** are Morning 06:00-14:00, Evening 14:00-22:00 and Night 22:00-06:00.
  The night shift belongs to the date it starts on. Daily totals still use the
  calendar date, so after-midnight entries count on the next day.
- **Sign-off records, it does not lock.** It stores who signed and what the shift
  added up to. Later entries and corrections still count, and the screen shows
  that the total has changed. Ward staff sign their own ward.
- **Entry time is the server's clock.** Entries cannot be backdated, so a missed
  weighing is logged when it is noticed.
- **A correction** can change weight, bags and category, not ward or time. To move
  an entry to another ward, correct it to 0 and log it again. Only the BMW officer
  corrects, as the spec says, not the admin.
- **One entry** is 1 g to 500 kg with 1 to 100 bags.
- **Storage flag.** Assumes the oldest waste leaves first: whatever is on site
  beyond what was logged within the limit must be older than the limit. Up to
  0.5 kg difference is ignored. It depends on every weighing being logged.
- **Storage log** covers yellow, red, white and blue, not general waste. A second
  record for the same day replaces the first on screen; both are kept.
- **Demo storage records** follow daily collection, so they do not match the
  half-monthly demo pick-ups. To be settled with pick-ups in Phase 4.
- **The nightly job** that stores flags arrives with backups in Phase 5. Until
  then flags are worked out when the page is opened.

## Phase 4

- **Permanent records.** Manifests, incidents and trainings work like waste
  entries: a correction is a new record with a reason, and the database rejects
  edits and deletes. A record entered by mistake can be cancelled, which is also
  a correction and can be undone by another.
- **Who does what** follows the spec's API table. Pick-ups and training are for
  the BMW officer only, not the admin. Ward staff report incidents and see only
  their own ward's. Only the officer corrects.
- **Logged against collected.** Each category is compared with what was logged
  since that category was last collected, up to the manifest's time. Leave a box
  empty if a category was not taken; type 0 if it was weighed as nothing. Waste
  the collector leaves behind shows as a surplus on the next manifest.
- **Signatures** are typed names, as the spec says: the signed-in officer and the
  collector's name. The printed manifest has lines to sign by hand.
- **Vehicle and operator log** is built from the manifests (visits, weight,
  drivers and collectors per vehicle). There is no separate vehicle register, as
  the data model has no table for one.
- **Staff ID** on an incident may not contain spaces, to stop a name being typed
  there. Descriptions are free text: the screen asks for no patient details but
  cannot enforce it.
- **One manifest line** is at most 5,000 kg.
- **Demo data** keeps the spec's 24 pick-ups a year. Its storage records are
  illustrative and do not reconcile with those pick-ups.
- **The pick-ups screen** shows the latest 12 manifests. Older ones are stored and
  returned by `GET /api/pickups`, but cannot be corrected from the screen.

## Phase 5

- **Form IV** follows the Punjab board's copy that the spec links, in English,
  since that is what a board receives. The rest of the screen is translated.
  Sections for treatment facilities (3 and 5(vii)) are marked not applicable.
- **What is counted and what is typed.** Waste weights, beds, authorisation,
  facility operator, vehicles, trainings, people trained and accidents come from
  the register. Everything else is typed once a year. Occupier, storage and
  equipment details are copied from the year before for checking.
- **Accidents** are needle-stick, sharps, spill and "other" incidents, not waste
  in the wrong bin. **Persons affected** counts each staff ID once, and each
  injury without an ID as one person. Both figures can be overridden or checked.
- **Monthly average** is the annual weight divided by the months the register
  covers in that year. **Kg per bed per day** is bio-medical waste only, over the
  days covered, using the bed count now on the hospital profile.
- **The CSV** lists every entry. Its `counted_grams` column is 0 for corrected
  entries, so it adds up to the report to the gram.
- **Charts** leave out general waste, which is far heavier than the rest. They use
  the legal bag colours, outlined and labelled because white and yellow are faint.
- **Admins** can see the dashboard and report and export them; only the admin sees
  the audit log.
- **Audit log** records changes, exports and storage flags, not sign-ins or
  page views. The database rejects edits to it.
- **Storage flags** are checked hourly while the app runs, not once a night, so a
  computer switched off at night still records them.
- **Backups** are GPG-encrypted (AES-256) `pg_dump` files. They sit on the same
  computer until someone copies them elsewhere.
- **Retention.** WasteLog never deletes waste records, so the retention setting is
  met by keeping the database and its backups.

## Phase 6

- **Landing page** at `/`. Signed-in staff skip it and go to the app, and an empty
  install still goes to setup.
- **Links** to the code and the demo come from `REPO_URL` and `DEMO_URL`, and are
  left out until set. The footer has no email address.
- **Demo mode** (`DEMO_MODE=true`) shows a banner and one-tap sign-in, and blocks
  changes to users and the hospital profile, since visitors share the accounts.
- **Nightly demo reset** (built in Phase 8) is described below.
- **Installable app.** The service worker caches no records and no signed-in
  pages. Browsers only allow it over HTTPS or on the server computer itself, so on
  a plain `http://` hospital address a phone gets a home-screen shortcut without
  the offline page. Nothing can be logged while the server is unreachable.
- **Hindi** was written without a native reviewer. The printed Form IV stays in
  English.

## Phase 7

- **Browser tests use their own copy of the app** (`docker-compose.e2e.yml`, port
  3110, database in memory). They set up a hospital from empty, so they never
  touch a real register and need a restart before each run.
- **CI** runs type check, unit tests, build, browser tests, the demo seed and a
  Docker Compose start. It has been rehearsed step by step on a PC but has not
  run on GitHub, as there is no remote yet.
- **Lighthouse is not part of CI.** Scores on the development PC vary too much to
  gate on. Measure the landing page once it is deployed.
- **Not built:** export or deletion of one staff member's data on request (spec
  section 8). Deletion conflicts with records that must be kept, so it needs a
  decision first.

## Phase 8

- **Nightly demo reset** (agreed with the owner). `GET /api/demo/reset` empties
  every table and seeds the invented hospital again, in one transaction. It is
  the one route that deletes records, so it needs `DEMO_MODE=true`, a
  `CRON_SECRET` in place of a role (the scheduler has no user), and a database
  that is empty or holds the demo hospital. The append-only rules for rows are
  unchanged.
- **Demo region** is Singapore, to sit beside the database.

## Known issues

- **React error #418** (page loading mismatch) was seen in earlier phases, about
  2 to 8 loads in 100. In Phase 7 it did not appear in 450 page loads or in the
  browser tests. The cause was never found, so it may come back; the browser
  tests note it without failing.
