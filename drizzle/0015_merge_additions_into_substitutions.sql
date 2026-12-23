-- Addition rules merge into substitution rules: a substitution may now be on any day of its
-- recurrence (on an occurrence it takes its place; elsewhere it is an additional day).
-- Additional tasks become substitution tasks of their date.
UPDATE "tasks"
SET "is_substitution_task" = true, "original_date" = "date"
WHERE "is_additional_task";
--> statement-breakpoint
UPDATE "task_history"
SET "is_substitution_task" = true, "original_date" = "date"
WHERE "is_additional_task";
--> statement-breakpoint
-- Each addition { id, taskId, date } becomes a substitution { id, taskId, date }.
UPDATE "recurrent_tasks"
SET "exceptions" = ("exceptions" - 'additions') || jsonb_build_object(
  'substitutions',
  coalesce("exceptions"->'substitutions', '[]'::jsonb) || coalesce("exceptions"->'additions', '[]'::jsonb)
)
WHERE "exceptions" ? 'additions';
--> statement-breakpoint
ALTER TABLE "tasks" DROP COLUMN "is_additional_task";--> statement-breakpoint
ALTER TABLE "task_history" DROP COLUMN "is_additional_task";
