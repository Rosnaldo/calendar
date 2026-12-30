ALTER TABLE "recurrent_tasks" RENAME COLUMN "limite_date" TO "end_at";--> statement-breakpoint
ALTER TABLE "recurrent_tasks" ADD COLUMN "start_from" date;--> statement-breakpoint
-- Until now a recurrence applied from its service date.
UPDATE "recurrent_tasks" SET "start_from" = "date";
