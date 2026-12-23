-- A substitution rule now names only the occurrence it replaces: { id, taskId?, date }.
-- Old rules held originalDate and newDate; the occurrence is originalDate.
UPDATE "recurrent_tasks"
SET "exceptions" = jsonb_set(
  "exceptions",
  '{substitutions}',
  (
    SELECT coalesce(jsonb_agg((s - 'originalDate' - 'newDate') || jsonb_build_object('date', s->'originalDate')), '[]'::jsonb)
    FROM jsonb_array_elements("exceptions"->'substitutions') AS s
  )
)
WHERE jsonb_typeof("exceptions"->'substitutions') = 'array'
  AND jsonb_array_length("exceptions"->'substitutions') > 0;
--> statement-breakpoint
-- Substitution tasks can no longer move to another day: put moved ones back on their occurrence.
UPDATE "tasks"
SET "date" = "original_date"
WHERE "is_substitution_task" AND "original_date" IS NOT NULL AND "date" <> "original_date";
