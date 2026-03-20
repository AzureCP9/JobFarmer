import { getRequiredEnv } from "@/common/env";
import type { JobEnrichmentAiConfig } from "@/common/ai/jobEnrichmentClient";

export type LinkedInIngestionConfig = {
    ai: JobEnrichmentAiConfig;
    enableReview: boolean;
};

export const linkedInIngestionConfig: LinkedInIngestionConfig = {
    ai: {
        provider: "azure-openai",
        apiKey: getRequiredEnv("AZURE_OPEN_AI_API_KEY", "AZURE_OPENAI_API_KEY"),
        baseURL: getRequiredEnv(
            "AZURE_OPEN_AI_BASE_URL",
            "AZURE_OPENAI_BASE_URL",
        ),
        deployment: "gpt-4o-mini",
    },
    // ai: {
    //     provider: "ollama",
    //     model: "qwen3:30b",
    // },
    enableReview: false,
};
