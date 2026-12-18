-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'OFFICER', 'WARD', 'COLLECTOR');

-- CreateEnum
CREATE TYPE "WardKind" AS ENUM ('WARD', 'OT', 'LAB', 'LAUNDRY', 'KITCHEN', 'OTHER');

-- CreateEnum
CREATE TYPE "CategoryCode" AS ENUM ('YELLOW', 'RED', 'WHITE', 'BLUE', 'GENERAL');

-- CreateEnum
CREATE TYPE "IncidentKind" AS ENUM ('NEEDLE_STICK', 'SHARPS_INJURY', 'SPILL', 'MIXING_ERROR', 'OTHER');

-- CreateTable
CREATE TABLE "hospital" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "beds" INTEGER NOT NULL,
    "authorisation_no" TEXT,
    "auth_valid_to" DATE,
    "cbwtf_name" TEXT,
    "cbwtf_contact" TEXT,
    "settings" JSONB NOT NULL DEFAULT '{"storageLimitHours": 48, "retentionYears": 5}',

    CONSTRAINT "hospital_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "ward_id" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wards" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "WardKind" NOT NULL,
    "qr_code" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "wards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "code" "CategoryCode" NOT NULL,
    "label_en" TEXT NOT NULL,
    "label_hi" TEXT NOT NULL,
    "colour" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waste_entries" (
    "id" TEXT NOT NULL,
    "ward_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "grams" INTEGER NOT NULL,
    "bags" INTEGER NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "entered_by" TEXT NOT NULL,
    "corrects_entry_id" TEXT,
    "correction_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waste_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "storage_snapshots" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "category_id" TEXT NOT NULL,
    "grams_stored" INTEGER NOT NULL,
    "recorded_by" TEXT NOT NULL,

    CONSTRAINT "storage_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickups" (
    "id" TEXT NOT NULL,
    "date_time" TIMESTAMPTZ(3) NOT NULL,
    "vehicle_no" TEXT NOT NULL,
    "driver_name" TEXT NOT NULL,
    "collector_name" TEXT NOT NULL,
    "signed_by" TEXT NOT NULL,
    "notes" TEXT,

    CONSTRAINT "pickups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_lines" (
    "id" TEXT NOT NULL,
    "pickup_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "grams_collected" INTEGER NOT NULL,

    CONSTRAINT "pickup_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidents" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "ward_id" TEXT,
    "kind" "IncidentKind" NOT NULL,
    "staff_ref" TEXT,
    "description" TEXT NOT NULL,
    "action_taken" TEXT NOT NULL,
    "reported_by" TEXT NOT NULL,

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "trainings" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "topic" TEXT NOT NULL,
    "trainer" TEXT NOT NULL,
    "attendees_count" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "trainings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "annual_report_data" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "treatment_json" JSONB NOT NULL DEFAULT '{}',
    "recyclables_json" JSONB NOT NULL DEFAULT '{}',
    "other_json" JSONB NOT NULL DEFAULT '{}',
    "certified_by" TEXT,
    "certified_on" DATE,

    CONSTRAINT "annual_report_data_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ip" TEXT,
    "meta" JSONB,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "wards_name_key" ON "wards"("name");

-- CreateIndex
CREATE UNIQUE INDEX "wards_qr_code_key" ON "wards"("qr_code");

-- CreateIndex
CREATE UNIQUE INDEX "categories_code_key" ON "categories"("code");

-- CreateIndex
CREATE UNIQUE INDEX "waste_entries_corrects_entry_id_key" ON "waste_entries"("corrects_entry_id");

-- CreateIndex
CREATE INDEX "waste_entries_at_idx" ON "waste_entries"("at");

-- CreateIndex
CREATE INDEX "waste_entries_ward_id_at_idx" ON "waste_entries"("ward_id", "at");

-- CreateIndex
CREATE INDEX "storage_snapshots_date_category_id_idx" ON "storage_snapshots"("date", "category_id");

-- CreateIndex
CREATE INDEX "pickups_date_time_idx" ON "pickups"("date_time");

-- CreateIndex
CREATE UNIQUE INDEX "pickup_lines_pickup_id_category_id_key" ON "pickup_lines"("pickup_id", "category_id");

-- CreateIndex
CREATE INDEX "incidents_at_idx" ON "incidents"("at");

-- CreateIndex
CREATE INDEX "trainings_date_idx" ON "trainings"("date");

-- CreateIndex
CREATE UNIQUE INDEX "annual_report_data_year_key" ON "annual_report_data"("year");

-- CreateIndex
CREATE INDEX "audit_log_at_idx" ON "audit_log"("at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_entries" ADD CONSTRAINT "waste_entries_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_entries" ADD CONSTRAINT "waste_entries_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_entries" ADD CONSTRAINT "waste_entries_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waste_entries" ADD CONSTRAINT "waste_entries_corrects_entry_id_fkey" FOREIGN KEY ("corrects_entry_id") REFERENCES "waste_entries"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "storage_snapshots" ADD CONSTRAINT "storage_snapshots_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "storage_snapshots" ADD CONSTRAINT "storage_snapshots_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickups" ADD CONSTRAINT "pickups_signed_by_fkey" FOREIGN KEY ("signed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_lines" ADD CONSTRAINT "pickup_lines_pickup_id_fkey" FOREIGN KEY ("pickup_id") REFERENCES "pickups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_lines" ADD CONSTRAINT "pickup_lines_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Weights and counts are never negative.
ALTER TABLE "waste_entries"
  ADD CONSTRAINT "waste_entries_grams_check" CHECK ("grams" >= 0),
  ADD CONSTRAINT "waste_entries_bags_check" CHECK ("bags" >= 0),
  -- A correction needs both the original and a reason; a normal entry has neither.
  ADD CONSTRAINT "waste_entries_correction_check" CHECK (
    ("corrects_entry_id" IS NULL AND "correction_reason" IS NULL)
    OR ("corrects_entry_id" IS NOT NULL
        AND "correction_reason" IS NOT NULL
        AND length(btrim("correction_reason")) > 0
        AND "corrects_entry_id" <> "id")
  );

ALTER TABLE "storage_snapshots"
  ADD CONSTRAINT "storage_snapshots_grams_check" CHECK ("grams_stored" >= 0);
ALTER TABLE "pickup_lines"
  ADD CONSTRAINT "pickup_lines_grams_check" CHECK ("grams_collected" >= 0);
ALTER TABLE "hospital"
  ADD CONSTRAINT "hospital_beds_check" CHECK ("beds" >= 0);
ALTER TABLE "trainings"
  ADD CONSTRAINT "trainings_attendees_check" CHECK ("attendees_count" >= 0);

-- Waste entries are append-only.
CREATE FUNCTION "waste_entries_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'waste_entries is append-only: add a correction entry instead';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "waste_entries_no_update_delete"
  BEFORE UPDATE OR DELETE ON "waste_entries"
  FOR EACH ROW EXECUTE FUNCTION "waste_entries_append_only"();
