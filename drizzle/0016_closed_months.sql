CREATE TABLE "closed_months" (
	"id" text PRIMARY KEY NOT NULL,
	"year" text NOT NULL,
	"month" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "closed_months_one_per_month" UNIQUE("year","month")
);
--> statement-breakpoint
-- Every month that already has history is closed, and so is every month between
-- them: there is no history in an open month, and no open month before a closed one.
INSERT INTO "closed_months" ("id", "year", "month")
SELECT 'closed-month-' || to_char(m, 'YYYY-MM'), to_char(m, 'YYYY'), to_char(m, 'MM')
FROM (
  SELECT date_trunc('month', min(d)) AS first, date_trunc('month', max(d)) AS last
  FROM (
    SELECT "date" AS d FROM "task_history"
    UNION ALL
    SELECT "date" AS d FROM "team_day_employees_history"
  ) AS dates
) AS bounds,
generate_series(bounds.first, bounds.last, interval '1 month') AS m
ON CONFLICT DO NOTHING;
