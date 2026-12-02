ALTER TABLE "service_requests"
  ADD COLUMN IF NOT EXISTS "staff_note" TEXT,
  ADD COLUMN IF NOT EXISTS "call_log" JSONB;

ALTER TABLE "contact_submissions"
  ADD COLUMN IF NOT EXISTS "assigned_manager_id" TEXT;

CREATE INDEX IF NOT EXISTS "contact_submissions_assigned_manager_id_idx"
  ON "contact_submissions"("assigned_manager_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'contact_submissions_assigned_manager_id_fkey'
  ) THEN
    ALTER TABLE "contact_submissions"
      ADD CONSTRAINT "contact_submissions_assigned_manager_id_fkey"
      FOREIGN KEY ("assigned_manager_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
