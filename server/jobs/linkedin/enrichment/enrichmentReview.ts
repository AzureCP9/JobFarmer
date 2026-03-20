import type { JobEnrichmentAiClient } from "@/common/ai/jobEnrichmentClient";
import {
    buildReviewUserPrompt,
    buildReviewEnrichmentSystemPrompt,
} from "./prompts";
import { runLinkedInEnrichmentPassAsync } from "./enrich";
import { linkedInJobEnrichmentStructuredOutputSchema } from "./schemas";
import type { LinkedInJobEnrichment } from "./types";

export const reviewLinkedInJobEnrichmentAsync = async (input: {
    client: JobEnrichmentAiClient;
    title: string;
    jobPrompt: string;
    enrichment: LinkedInJobEnrichment;
    startedAt: number;
    onStreamUpdate?: (content: string) => void;
}): Promise<LinkedInJobEnrichment> => {
    const reviewSystemPrompt = buildReviewEnrichmentSystemPrompt({
        includeSchemaInPrompt: input.client.capabilities.includeSchemaInPrompt,
    });

    return runLinkedInEnrichmentPassAsync({
        client: input.client,
        title: input.title,
        phase: "review",
        startedAt: input.startedAt,
        ...(input.client.capabilities.usesStructuredOutputs
            ? {
                  structuredOutput: {
                      name: "linkedin_job_enrichment_review",
                      strict: true,
                      schema: linkedInJobEnrichmentStructuredOutputSchema,
                  },
              }
            : {}),
        ...(input.onStreamUpdate ? { onStreamUpdate: input.onStreamUpdate } : {}),
        baseMessages: [
            {
                role: "system" as const,
                content: reviewSystemPrompt,
            },
            {
                role: "user" as const,
                content: buildReviewUserPrompt(input.jobPrompt, input.enrichment),
            },
        ],
    });
};
