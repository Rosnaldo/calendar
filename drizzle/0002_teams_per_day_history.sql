CREATE TABLE "teams_per_day_history" (
	"date" date PRIMARY KEY NOT NULL,
	"teams" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
