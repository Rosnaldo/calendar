CREATE TABLE "team_day_employees" (
	"date" date NOT NULL,
	"team_id" text NOT NULL,
	"employee_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "team_day_employees_date_team_id_employee_id_pk" PRIMARY KEY("date","team_id","employee_id"),
	CONSTRAINT "team_day_employees_one_team_per_day" UNIQUE("date","employee_id")
);
--> statement-breakpoint
CREATE TABLE "team_days" (
	"date" date NOT NULL,
	"team_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_days_date_team_id_pk" PRIMARY KEY("date","team_id")
);
--> statement-breakpoint
ALTER TABLE "team_day_employees" ADD CONSTRAINT "team_day_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_day_employees" ADD CONSTRAINT "team_day_employees_team_day_fk" FOREIGN KEY ("date","team_id") REFERENCES "public"."team_days"("date","team_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_days" ADD CONSTRAINT "team_days_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;