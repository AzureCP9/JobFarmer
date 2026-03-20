ALTER TABLE "jobs" ADD COLUMN "frameworks_libraries" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "platforms" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "developer_tools" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" ADD COLUMN "hardware_technologies" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "jobs" DROP COLUMN "technologies";