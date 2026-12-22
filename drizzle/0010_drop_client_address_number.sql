-- Keep the numbers already saved: "Rua X" + "123" -> "Rua X, 123".
UPDATE "clients" SET "address" = CASE
  WHEN coalesce(trim("address"), '') = '' THEN trim("address_number")
  ELSE trim("address") || ', ' || trim("address_number")
END
WHERE coalesce(trim("address_number"), '') <> '';--> statement-breakpoint
ALTER TABLE "clients" DROP COLUMN "address_number";
