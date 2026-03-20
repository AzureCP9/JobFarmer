import type { jobsTable } from "../schemas/jobs";

export type JobDbRead = typeof jobsTable.$inferSelect;
export type JobDbInsert = typeof jobsTable.$inferInsert;
