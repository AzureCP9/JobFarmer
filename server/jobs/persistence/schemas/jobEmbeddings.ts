import { index, integer, pgTable, varchar } from "drizzle-orm/pg-core";
import { vector } from "drizzle-orm/pg-core";
import { dbEntityTimestamps } from "../../../common/persistence/dbEntityTimestamps";
import { DataStandards } from "../../../common/persistence/dataStandards";
import { jobsTable } from "./jobs";

export const jobEmbeddingsTable = pgTable(
    "job_embeddings",
    {
        id: varchar("id", { length: DataStandards.GuidLength }).primaryKey(),
        jobId: varchar("job_id", { length: DataStandards.GuidLength })
            .notNull()
            .references(() => jobsTable.id),
        model: varchar("model", {
            length: DataStandards.EmbeddingModelMaxLength,
        }).notNull(),
        dimensions: integer("dimensions").notNull(),
        embedding: vector("embedding", {
            dimensions: DataStandards.JobEmbeddingDimensions,
        }).notNull(),
        ...dbEntityTimestamps,
    },
    (table) => [
        index("job_embeddings_job_id_idx").on(table.jobId),
        index("job_embeddings_model_idx").on(table.model),
    ],
);
