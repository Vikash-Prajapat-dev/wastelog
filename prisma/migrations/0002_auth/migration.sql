-- Raising this signs a user out everywhere (password reset).
ALTER TABLE "users" ADD COLUMN "session_version" INTEGER NOT NULL DEFAULT 0;

-- One installation serves one hospital. This also stops two first-run setups racing.
CREATE UNIQUE INDEX "hospital_singleton" ON "hospital" ((true));
