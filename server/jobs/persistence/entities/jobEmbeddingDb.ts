import type { jobEmbeddingsTable } from "../schemas/jobEmbeddings";

export type JobEmbeddingDbRead = typeof jobEmbeddingsTable.$inferSelect;
export type JobEmbeddingDbInsert = typeof jobEmbeddingsTable.$inferInsert;
