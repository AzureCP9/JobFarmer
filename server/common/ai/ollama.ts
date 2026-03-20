import { Ollama } from "ollama";

export const ollama = new Ollama({
    host: process.env.OLLAMA_HOST ?? "http://127.0.0.1:11434",
});

export const ollamaJobIngestModel =
    process.env.OLLAMA_JOB_INGEST_MODEL ?? "qwen3:8b";

export const ollamaJobEmbeddingModel =
    process.env.OLLAMA_JOB_EMBEDDING_MODEL ?? "qwen3-embedding:latest";
