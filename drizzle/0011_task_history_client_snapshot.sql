ALTER TABLE "task_history" ADD COLUMN "client" jsonb;--> statement-breakpoint
-- Copy each row's client as it is now (same keys as the frontend Client type).
-- A row whose client no longer exists keeps no client.
UPDATE "task_history" AS h
SET "client" = jsonb_strip_nulls(jsonb_build_object(
  'id', c."id",
  'name', c."name",
  'address', c."address",
  'addressComplement', c."address_complement",
  'phone', c."phone",
  'email', c."email"
))
FROM "clients" AS c
WHERE c."id" = h."client_id";
