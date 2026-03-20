CREATE TABLE "job_embeddings" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"job_id" varchar(36) NOT NULL,
	"model" varchar(255) NOT NULL,
	"dimensions" integer NOT NULL,
	"embedding" vector(1024) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"external_id" varchar(128) NOT NULL,
	"source" varchar(32) NOT NULL,
	"url" varchar(2048) NOT NULL,
	"status" varchar(32) NOT NULL,
	"title" varchar(255) NOT NULL,
	"company" varchar(255),
	"description" varchar(8192) NOT NULL,
	"work_arrangement_type" varchar(32),
	"work_arrangement_location" varchar(255),
	"authorization" varchar(255),
	"employment_kind" varchar(32),
	"employment_schedule" varchar(32),
	"employment_ir35_status" varchar(32),
	"employment_duration" varchar(64),
	"salary_kind" varchar(32),
	"salary_min" integer,
	"salary_max" integer,
	"salary_value" integer,
	"salary_currency" varchar(3),
	"salary_interval" varchar(32),
	"seniority" varchar(32),
	"submission_deadline" timestamp with time zone,
	"posted_at" timestamp with time zone NOT NULL,
	"technologies" jsonb NOT NULL,
	"languages" jsonb NOT NULL,
	"cloud_providers" jsonb NOT NULL,
	"database_technologies" jsonb NOT NULL,
	"stack_focus" varchar(32),
	"benefits" jsonb NOT NULL,
	"qualifications" jsonb,
	"experience" varchar(1024),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "job_embeddings" ADD CONSTRAINT "job_embeddings_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "job_embeddings_job_id_idx" ON "job_embeddings" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "job_embeddings_model_idx" ON "job_embeddings" USING btree ("model");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_source_external_id_idx" ON "jobs" USING btree ("source","external_id");--> statement-breakpoint
CREATE INDEX "jobs_status_idx" ON "jobs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "jobs_posted_at_idx" ON "jobs" USING btree ("posted_at");