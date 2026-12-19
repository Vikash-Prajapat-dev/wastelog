CREATE TYPE "Shift" AS ENUM ('MORNING', 'EVENING', 'NIGHT');

ALTER TABLE "storage_snapshots"
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "shift_sign_offs" (
    "id" TEXT NOT NULL,
    "ward_id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "shift" "Shift" NOT NULL,
    "signed_by" TEXT NOT NULL,
    "signed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "entry_count" INTEGER NOT NULL,
    "total_grams" INTEGER NOT NULL,

    CONSTRAINT "shift_sign_offs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "shift_sign_offs_ward_id_date_shift_key" ON "shift_sign_offs"("ward_id", "date", "shift");
CREATE INDEX "shift_sign_offs_date_idx" ON "shift_sign_offs"("date");

ALTER TABLE "shift_sign_offs" ADD CONSTRAINT "shift_sign_offs_ward_id_fkey"
  FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shift_sign_offs" ADD CONSTRAINT "shift_sign_offs_signed_by_fkey"
  FOREIGN KEY ("signed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Storage records and sign-offs are append-only too.
CREATE FUNCTION "records_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "storage_snapshots_no_update_delete"
  BEFORE UPDATE OR DELETE ON "storage_snapshots"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
CREATE TRIGGER "shift_sign_offs_no_update_delete"
  BEFORE UPDATE OR DELETE ON "shift_sign_offs"
  FOR EACH ROW EXECUTE FUNCTION "records_append_only"();
