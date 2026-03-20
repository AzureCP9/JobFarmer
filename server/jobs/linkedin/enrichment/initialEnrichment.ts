import type { JobEnrichmentAiClient } from "@/common/ai/jobEnrichmentClient";
import type { LinkedInJob } from "../linkedinJob";
import {
    buildInitialEnrichmentSystemPrompt,
    buildReviewEnrichmentSystemPrompt,
    formatJobForEnrichmentPrompt,
} from "./prompts";
import { runLinkedInEnrichmentPassAsync } from "./enrich";
import { linkedInJobEnrichmentStructuredOutputSchema } from "./schemas";
import type { LinkedInJobEnrichment } from "./types";

export const enrichLinkedInJobInitialAsync = async (
    job: LinkedInJob,
    client: JobEnrichmentAiClient,
    startedAt: number,
    onStreamUpdate?: (content: string) => void,
): Promise<{ enrichment: LinkedInJobEnrichment; jobPrompt: string }> => {
    const jobPrompt = formatJobForEnrichmentPrompt(job);
    const includeSchemaInPrompt = client.capabilities.includeSchemaInPrompt;
    const initialSystemPrompt = buildInitialEnrichmentSystemPrompt({
        includeSchemaInPrompt,
    });

    console.log(
        `[linkedin-ingest:enrich:debug] start title="${job.title}" systemChars=${initialSystemPrompt.length} userChars=${jobPrompt.length} totalChars=${initialSystemPrompt.length + jobPrompt.length}`,
    );

    const enrichment = await runLinkedInEnrichmentPassAsync({
        client,
        title: job.title,
        phase: "initial",
        startedAt,
        ...(client.capabilities.usesStructuredOutputs
            ? {
                  structuredOutput: {
                      name: "linkedin_job_enrichment",
                      strict: true,
                      schema: linkedInJobEnrichmentStructuredOutputSchema,
                  },
              }
            : {}),
        ...(onStreamUpdate ? { onStreamUpdate } : {}),
        baseMessages: [
            {
                role: "system" as const,
                content: initialSystemPrompt,
            },
            {
                role: "user" as const,
                content: jobPrompt,
            },
        ],
    });

    return {
        enrichment,
        jobPrompt,
    };
};
