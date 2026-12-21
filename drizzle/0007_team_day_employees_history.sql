CREATE TABLE "team_day_employees_history" (
	"date" date NOT NULL,
	"team_id" text NOT NULL,
	"employee_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	CONSTRAINT "team_day_employees_history_date_team_id_employee_id_pk" PRIMARY KEY("date","team_id","employee_id"),
	CONSTRAINT "team_day_employees_history_one_team_per_day" UNIQUE("date","employee_id")
);
--> statement-breakpoint
-- Keeps the days already recorded: one row per employee of each team.
INSERT INTO "team_day_employees_history" ("date", "team_id", "employee_id", "position", "name", "email", "phone")
SELECT h."date", coalesce(t."id", team.value->>'slug'), emp.value->>'id', emp.ordinality - 1,
	emp.value->>'name', emp.value->>'email', emp.value->>'phone'
FROM "teams_per_day_history" h
CROSS JOIN LATERAL jsonb_array_elements(h."teams") AS team(value)
CROSS JOIN LATERAL jsonb_array_elements(team.value->'employees') WITH ORDINALITY AS emp(value, ordinality)
LEFT JOIN "teams" t ON t."slug" = team.value->>'slug';
--> statement-breakpoint
DROP TABLE "teams_per_day_history";
