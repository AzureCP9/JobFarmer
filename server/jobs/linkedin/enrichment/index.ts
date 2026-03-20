import type { JobEnrichmentAiClient } from "@/common/ai/jobEnrichmentClient";
import type { LinkedInJob } from "../linkedinJob";
import { enrichLinkedInJobInitialAsync } from "./initialEnrichment";
import { reviewLinkedInJobEnrichmentAsync } from "./enrichmentReview";
import type {
    EnrichedLinkedInJob,
    LinkedInJobEnrichmentStreamUpdate,
} from "./types";

export * from "./types";

export const enrichLinkedinJobAsync = async (
    job: LinkedInJob,
    client: JobEnrichmentAiClient,
    options?: {
        enableReview?: boolean;
    },
    onStreamUpdate?: (content: string) => void,
): Promise<EnrichedLinkedInJob> => {
    const startedAt = Date.now();
    const initial = await enrichLinkedInJobInitialAsync(
        job,
        client,
        startedAt,
        onStreamUpdate,
    );

    let enrichment = initial.enrichment;
    const shouldReview = options?.enableReview ?? true;

    if (!shouldReview) {
        console.log(
            `[linkedin-ingest:enrich:debug] review skipped title="${job.title}"`,
        );
    } else {
        try {
            enrichment = await reviewLinkedInJobEnrichmentAsync({
                client,
                title: job.title,
                jobPrompt: initial.jobPrompt,
                enrichment: initial.enrichment,
                startedAt,
                ...(onStreamUpdate ? { onStreamUpdate } : {}),
            });
        } catch (error) {
            console.log(
                `[linkedin-ingest:enrich:debug] review fallback title="${job.title}" reason=${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    return {
        linkedInJob: job,
        enrichment,
    };
};

export const enrichLinkedInJobsAsync = async (
    jobs: LinkedInJob[],
    client: JobEnrichmentAiClient,
    options?: {
        enableReview?: boolean;
    },
    onStreamUpdate?: (update: LinkedInJobEnrichmentStreamUpdate) => void,
): Promise<EnrichedLinkedInJob[]> => {
    const results: EnrichedLinkedInJob[] = [];

    for (const [index, job] of jobs.entries()) {
        const enrichedJob = await enrichLinkedinJobAsync(
            job,
            client,
            options,
            (content) =>
                onStreamUpdate?.({
                    index,
                    total: jobs.length,
                    job,
                    content,
                }),
        );
        results.push(enrichedJob);
    }

    return results;
};
