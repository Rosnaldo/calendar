ALTER TABLE "tasks" ADD COLUMN "is_additional_task" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "task_history" ADD COLUMN "is_additional_task" boolean DEFAULT false NOT NULL;