ALTER TABLE "team_day_employees" DROP CONSTRAINT "team_day_employees_team_day_fk";--> statement-breakpoint
DROP TABLE "team_days";--> statement-breakpoint
ALTER TABLE "team_day_employees" ADD CONSTRAINT "team_day_employees_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;
