CREATE TABLE "clients" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"address_number" text,
	"address_complement" text,
	"phone" text,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recurrent_task_employees" (
	"recurrent_task_id" text NOT NULL,
	"employee_id" text NOT NULL,
	CONSTRAINT "recurrent_task_employees_recurrent_task_id_employee_id_pk" PRIMARY KEY("recurrent_task_id","employee_id")
);
--> statement-breakpoint
CREATE TABLE "recurrent_tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"team_id" text,
	"client_id" text,
	"date" date NOT NULL,
	"start_hour" real NOT NULL,
	"duration" real NOT NULL,
	"client_notes" text,
	"recurrence_type" text,
	"recurrence_weekdays" text[],
	"completed_dates" text[],
	"valid_until" date,
	"limite_date" date,
	"exceptions" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_employees" (
	"task_id" text NOT NULL,
	"employee_id" text NOT NULL,
	CONSTRAINT "task_employees_task_id_employee_id_pk" PRIMARY KEY("task_id","employee_id")
);
--> statement-breakpoint
CREATE TABLE "task_history" (
	"id" text PRIMARY KEY NOT NULL,
	"team_id" text,
	"client_id" text,
	"date" date NOT NULL,
	"start_hour" real NOT NULL,
	"duration" real NOT NULL,
	"client_notes" text,
	"is_substitution_task" boolean DEFAULT false NOT NULL,
	"recurrent_task_id" text,
	"original_date" date,
	"is_recurrent" boolean DEFAULT false NOT NULL,
	"recurrence_type" text,
	"employees" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"team_id" text,
	"client_id" text,
	"date" date NOT NULL,
	"start_hour" real NOT NULL,
	"duration" real NOT NULL,
	"client_notes" text,
	"is_substitution_task" boolean DEFAULT false NOT NULL,
	"recurrent_task_id" text,
	"original_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teams" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "teams_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" ADD CONSTRAINT "recurrent_task_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_task_employees" ADD CONSTRAINT "recurrent_task_employees_task_fk" FOREIGN KEY ("recurrent_task_id") REFERENCES "public"."recurrent_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_tasks" ADD CONSTRAINT "recurrent_tasks_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrent_tasks" ADD CONSTRAINT "recurrent_tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_employees" ADD CONSTRAINT "task_employees_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_employees" ADD CONSTRAINT "task_employees_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_recurrent_task_id_recurrent_tasks_id_fk" FOREIGN KEY ("recurrent_task_id") REFERENCES "public"."recurrent_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "recurrent_tasks_team_idx" ON "recurrent_tasks" USING btree ("team_id");--> statement-breakpoint
CREATE INDEX "task_history_date_idx" ON "task_history" USING btree ("date");--> statement-breakpoint
CREATE INDEX "tasks_date_idx" ON "tasks" USING btree ("date");--> statement-breakpoint
CREATE INDEX "tasks_team_date_idx" ON "tasks" USING btree ("team_id","date");