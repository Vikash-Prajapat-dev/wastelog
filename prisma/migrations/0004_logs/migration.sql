-- Manifests, incidents and trainings are append-only: a correction is a new record.

ALTER TABLE "pickups"
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "corrects_id" TEXT,
  ADD COLUMN "correction_reason" TEXT,
  ADD COLUMN "cancelled" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "pickups_corrects_id_key" ON "pickups"("corrects_id");
ALTER TABLE "pickups" ADD CONSTRAINT "pickups_corrects_id_fkey"
  FOREIGN KEY ("corrects_id") REFERENCES "pickups"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "incidents"
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "corrects_id" TEXT,
  ADD COLUMN "correction_reason" TEXT,
  ADD COLUMN "cancelled" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "incidents_corrects_id_key" ON "incidents"("corrects_id");
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_corrects_id_fkey"
  FOREIGN KEY ("corrects_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "trainings"
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "corrects_id" TEXT,
  ADD COLUMN "correction_reason" TEXT,
  ADD COLUMN "cancelled" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "trainings_corrects_id_key" ON "trainings"("corrects_id");
ALTER TABLE "trainings" ADD CONSTRAINT "trainings_corrects_id_fkey"
  FOREIGN KEY ("corrects_id") REFERENCES "trainings"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

CREATE TRIGGER "pickups_no_update_delete"
  BEFORE UPDATE OR DELETE ON "pickups"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
CREATE TRIGGER "pickup_lines_no_update_delete"
  BEFORE UPDATE OR DELETE ON "pickup_lines"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
CREATE TRIGGER "incidents_no_update_delete"
  BEFORE UPDATE OR DELETE ON "incidents"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
CREATE TRIGGER "trainings_no_update_delete"
  BEFORE UPDATE OR DELETE ON "trainings"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
