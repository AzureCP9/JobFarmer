import { v7 as uuidv7 } from "uuid";
import { ollamaJobEmbeddingModel } from "@/common/ai/ollama";
import type { JobEmbedding } from "@/jobs/embedding";
import type { JobEmbeddingDbInsert } from "../entities/jobEmbeddingDb";

export const mapJobEmbeddingToJobEmbeddingDbInsert = (
    jobEmbedding: JobEmbedding,
    jobId: string = jobEmbedding.job.id,
): JobEmbeddingDbInsert => ({
    id: uuidv7(),
    jobId,
    model: ollamaJobEmbeddingModel,
    dimensions: jobEmbedding.embedding.length,
    embedding: jobEmbedding.embedding,
});
