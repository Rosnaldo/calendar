ALTER TABLE "account" DROP CONSTRAINT "account_user_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" DROP CONSTRAINT "recurrent_task_employees_employee_id_employees_id_fk";
--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" DROP CONSTRAINT "recurrent_task_employees_task_fk";
--> statement-breakpoint
ALTER TABLE "recurrent_tasks" DROP CONSTRAINT "recurrent_tasks_client_id_clients_id_fk";
--> statement-breakpoint
ALTER TABLE "session" DROP CONSTRAINT "session_user_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "task_employees" DROP CONSTRAINT "task_employees_task_id_tasks_id_fk";
--> statement-breakpoint
ALTER TABLE "task_employees" DROP CONSTRAINT "task_employees_employee_id_employees_id_fk";
--> statement-breakpoint
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_client_id_clients_id_fk";
--> statement-breakpoint
ALTER TABLE "team_day_employees" DROP CONSTRAINT "team_day_employees_employee_id_employees_id_fk";
--> statement-breakpoint
ALTER TABLE "team_day_employees" DROP CONSTRAINT "team_day_employees_team_day_fk";
--> statement-breakpoint
ALTER TABLE "team_days" DROP CONSTRAINT "team_days_team_id_teams_id_fk";
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" ADD CONSTRAINT "recurrent_task_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" ADD CONSTRAINT "recurrent_task_employees_task_fk" FOREIGN KEY ("recurrent_task_id") REFERENCES "public"."recurrent_tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_tasks" ADD CONSTRAINT "recurrent_tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_employees" ADD CONSTRAINT "task_employees_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_employees" ADD CONSTRAINT "task_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_day_employees" ADD CONSTRAINT "team_day_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_day_employees" ADD CONSTRAINT "team_day_employees_team_day_fk" FOREIGN KEY ("date","team_id") REFERENCES "public"."team_days"("date","team_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_days" ADD CONSTRAINT "team_days_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE no action ON UPDATE no action;