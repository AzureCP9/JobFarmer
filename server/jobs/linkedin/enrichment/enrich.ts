import type {
    JobEnrichmentAiClient,
    JobEnrichmentMessage,
} from "@/common/ai/jobEnrichmentClient";
import type { SalaryInterval } from "../../domain";
import {
    buildEnrichmentRepairPrompt,
    describeEnrichmentRepairError,
} from "./prompts";
import { LinkedInJobEnrichmentRuntimeSchema } from "./schemas";
import type { LinkedInJobEnrichment } from "./types";

const maxEnrichmentRepairAttempts = 2;
const enrichmentRetryTemperature = 0.2;

export const runLinkedInEnrichmentPassAsync = async (input: {
    client: JobEnrichmentAiClient;
    title: string;
    phase: "initial" | "review";
    baseMessages: JobEnrichmentMessage[];
    structuredOutput?: {
        name: string;
        strict: boolean;
        schema: Record<string, unknown>;
    };
    startedAt: number;
    onStreamUpdate?: (content: string) => void;
}): Promise<LinkedInJobEnrichment> => {
    let latestContent = "";
    let lastError: unknown = undefined;

    for (
        let repairAttempt = 0;
        repairAttempt <= maxEnrichmentRepairAttempts;
        repairAttempt++
    ) {
        const messages =
            repairAttempt === 0
                ? input.baseMessages
                : [
                      ...input.baseMessages,
                      {
                          role: "assistant" as const,
                          content: latestContent,
                      },
                      {
                          role: "user" as const,
                          content: buildEnrichmentRepairPrompt(lastError),
                      },
                  ];

        latestContent = await input.client.runJsonPassAsync({
            messages,
            temperature: repairAttempt === 0 ? 0 : enrichmentRetryTemperature,
            ...(input.structuredOutput
                ? { structuredOutput: input.structuredOutput }
                : {}),
            ...(input.onStreamUpdate
                ? { onStreamUpdate: input.onStreamUpdate }
                : {}),
        });

        console.log(
            `[linkedin-ingest:enrich:debug] done title="${input.title}" phase=${input.phase} attempt=${repairAttempt + 1} outputChars=${latestContent.length} elapsed=${Date.now() - input.startedAt}ms`,
        );

        try {
            const parsed = stripNullOptionalFields(JSON.parse(latestContent));
            return toLinkedInJobEnrichment(
                LinkedInJobEnrichmentRuntimeSchema.parse(parsed),
            );
        } catch (error) {
            lastError = error;

            if (repairAttempt >= maxEnrichmentRepairAttempts) {
                throw error;
            }

            console.log(
                `[linkedin-ingest:enrich:debug] retry title="${input.title}" phase=${input.phase} nextAttempt=${repairAttempt + 2} reason=${describeEnrichmentRepairError(error)}`,
            );
        }
    }

    throw lastError;
};

const toLinkedInJobEnrichment = (
    enrichment: Awaited<
        ReturnType<typeof LinkedInJobEnrichmentRuntimeSchema.parse>
    >,
): LinkedInJobEnrichment => {
    return {
        programmingLanguages: enrichment.programmingLanguages,
        frameworksLibraries: enrichment.frameworksLibraries,
        developerTools: enrichment.developerTools,
        cloudProviders: enrichment.cloudProviders,
        databaseTechnologies: enrichment.databaseTechnologies,
        hardwareTechnologies: enrichment.hardwareTechnologies,
        benefits: enrichment.benefits,
        ...(enrichment.company ? { company: enrichment.company } : {}),
        ...(enrichment.authorization
            ? { authorization: enrichment.authorization }
            : {}),
        ...(enrichment.employment
            ? {
                  employment:
                      enrichment.employment.kind === "permanent"
                          ? {
                                kind: "permanent",
                            }
                          : enrichment.employment.kind === "contract"
                            ? {
                                  kind: "contract",
                                  ...(enrichment.employment.ir35Status
                                      ? {
                                            ir35Status:
                                                enrichment.employment
                                                    .ir35Status,
                                        }
                                      : {}),
                                  ...(enrichment.employment.duration
                                      ? {
                                            duration:
                                                enrichment.employment.duration,
                                        }
                                      : {}),
                              }
                            : {
                                  kind: "temporary",
                                  ...(enrichment.employment.duration
                                      ? {
                                            duration:
                                                enrichment.employment.duration,
                                        }
                                      : {}),
                              },
              }
            : {}),
        ...(enrichment.salary
            ? {
                  salary:
                      enrichment.salary.kind === "exact"
                          ? {
                                kind: "exact",
                                value: enrichment.salary.value,
                                currency: enrichment.salary.currency,
                                interval: enrichment.salary
                                    .interval as SalaryInterval,
                            }
                          : {
                                kind: "range",
                                min: enrichment.salary.min,
                                max: enrichment.salary.max,
                                currency: enrichment.salary.currency,
                                interval: enrichment.salary
                                    .interval as SalaryInterval,
                            },
              }
            : {}),
        ...(enrichment.seniority ? { seniority: enrichment.seniority } : {}),
        ...(enrichment.submissionDeadline
            ? { submissionDeadline: enrichment.submissionDeadline }
            : {}),
        ...(enrichment.stackFocus ? { stackFocus: enrichment.stackFocus } : {}),
        ...(enrichment.qualifications
            ? { qualifications: enrichment.qualifications }
            : {}),
        ...(enrichment.experience ? { experience: enrichment.experience } : {}),
    };
};

const stripNullOptionalFields = (value: unknown): unknown => {
    if (value === null) {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map(stripNullOptionalFields);
    }

    if (typeof value !== "object") {
        return value;
    }

    const record = { ...value } as Record<string, unknown>;

    for (const [key, nestedValue] of Object.entries(record)) {
        if (nestedValue === null) {
            delete record[key];
            continue;
        }

        record[key] = stripNullOptionalFields(nestedValue);
    }

    return record;
};
