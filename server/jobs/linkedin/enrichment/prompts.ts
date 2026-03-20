import { writeFile } from "node:fs/promises";
import z from "zod";
import type { LinkedInJob } from "../linkedinJob";
import type { LinkedInJobEnrichment } from "./types";
import { linkedInJobEnrichmentPromptSchema } from "./schemas";

const buildSchemaPromptSection = (includeSchemaInPrompt: boolean): string => {
    return includeSchemaInPrompt
        ? `Do not add fields outside this shape:
${linkedInJobEnrichmentPromptSchema}

`
        : "";
};

export const buildInitialEnrichmentSystemPrompt = (input: {
    includeSchemaInPrompt: boolean;
}): string =>
    `
Extract structured enrichment data from a scraped LinkedIn job posting.
Return one JSON object only.
${buildSchemaPromptSection(input.includeSchemaInPrompt)}Rules:
- Use only explicit facts. If unclear, omit the field.
- Never return null, placeholder text, empty objects, or extra fields.
- company is the company name only if explicitly stated
- qualifications is only for formal degrees, certifications, licences, or similar credentials.
- Do not split one degree or credential requirement into multiple qualification items unless the posting clearly lists separate credentials.
- experience is a very short 1-2 sentence summary of explicit required or desired experience only.
- only include salary when the posting explicitly states pay.
- omit employment if the job type is not clearly stated in the posting.
- Put technologies in the correct bucket. Languages go in programmingLanguages; frameworks, runtimes, SDKs, ORMs, and libraries go in frameworksLibraries; tools and platforms go in their own categories.

Examples:
- JavaScript, Python -> programmingLanguages
- React, Node.js, .NET, FastAPI, Express -> frameworksLibraries
- AWS -> cloudProviders
- SQL, PostgreSQL -> databaseTechnologies
- GitHub Actions, Docker, Terraform -> developerTools
- recruiter or agency name -> omit company
- confidential client or "our client" -> omit company
- descriptive phrase like "a technology consultancy" -> omit company
- role title or workplace word like "Software Engineer" or "Remote" -> omit company
`.trim();

export const buildReviewEnrichmentSystemPrompt = (input: {
    includeSchemaInPrompt: boolean;
}): string =>
    `
Review structured enrichment extracted from a LinkedIn job posting.
Return one corrected JSON object only.
${buildSchemaPromptSection(input.includeSchemaInPrompt)}Rules:
- Compare the extracted JSON to the posting and remove unsupported or speculative values.
- Prefer omission over guessing.
- Keep correct values unchanged.
- Preserve explicit values that are clearly stated in the posting, even if they appear only once.
- Never return null, placeholder text, empty objects, or extra fields.
- company must be the employer's exact proper name only. Omit company if the text is a recruiter name, agency name, confidential client, generic descriptor, company description, location word, or work arrangement word.
- qualifications is only for formal degrees, certifications, licences, or similar credentials.
- Keep a single degree or credential requirement as one qualification item unless the posting clearly lists separate credentials.
- benefits must be actual perks, compensation extras, or leave/health/wellbeing offerings. Remote, hybrid, on-site, location, office attendance, and visa restrictions are not benefits.
- Remove invented or inferred policy fields.
- Do not remove explicit technologies that are clearly named in the posting.

Examples:
- "on behalf of a confidential client", "London-based organisation", "company type: Early-stage B2B SaaS / Intelligence Platform" -> omit company
- Hera, MRJ, or similar recruiter/agency names -> omit company unless clearly the employer
- remote, hybrid, on-site, "London twice a week", "UK based" -> not benefits
- Express, Sequelize, Redux Toolkit, Tailwind CSS explicitly named in the posting -> keep them
- invented or placeholder values such as unknown IR35 status -> omit them
`.trim();

export const formatJobForEnrichmentPrompt = (job: LinkedInJob): string => {
    const lines = [
        `Job ID: ${job.id}`,
        `Title: ${job.title}`,
        `Posted Ago: ${job.postedAgo}`,
        `Location: ${job.location}`,
        `Employment Type: ${job.employmentType ?? "Unknown"}`,
        `Workplace Type: ${job.employmentLocationType ?? "Unknown"}`,
        `URL: ${job.url}`,
        "",
        "Description:",
        normalizePromptText(job.description),
    ];

    return lines.join("\n");
};

export const buildReviewUserPrompt = (
    jobPrompt: string,
    enrichment: LinkedInJobEnrichment,
): string => {
    return [
        "Original job posting:",
        jobPrompt,
        "",
        "Review the extracted JSON against the posting.",
        "Remove unsupported values, fix obvious extraction mistakes, and prefer omission over guessing.",
        "Common mistakes to correct:",
        '- recruiter or generic descriptors used as company names, for example "confidential client", "London-based organisation", or company type labels',
        "- frameworks, runtimes, SDKs, databases, cloud vendors, or tools placed in programmingLanguages",
        "- technologies added just because they are plausible for the role but are not explicitly mentioned in the posting",
        "- business software, certifications, locations, work arrangements, or marketing phrases placed into technology arrays",
        "- recruiter or agency names kept as company when the real employer is hidden or unspecified",
        "- explicit technologies removed even though they are clearly named in the posting",
        "- remote, hybrid, on-site, office attendance, or location text treated as benefits",
        '- placeholder values such as "unknown" kept for IR35 or similar policy fields',
        "- qualifications containing experience summaries, or experience containing formal credentials",
        "- authorization, IR35, salary, seniority, or stackFocus values that are inferred rather than explicit",
        "Return corrected JSON only.",
        "",
        "Extracted JSON:",
        JSON.stringify(enrichment, null, 2),
    ].join("\n");
};

export const buildEnrichmentRepairPrompt = (error: unknown): string => {
    return [
        "Your previous response was invalid.",
        "Return a corrected JSON object only.",
        "Do not explain anything.",
        "",
        "Validation failure:",
        describeEnrichmentRepairError(error),
    ].join("\n");
};

export const describeEnrichmentRepairError = (error: unknown): string => {
    if (error instanceof z.ZodError) {
        return JSON.stringify(error.issues, null, 2);
    }

    if (error instanceof Error) {
        return error.message;
    }

    return String(error);
};

export const buildEnrichmentRepairPromptExample = (): string => {
    return buildEnrichmentRepairPrompt([
        {
            code: "invalid_union",
            path: ["salary", "kind"],
            message: 'Invalid input. Expected "kind" to be "exact" or "range".',
        },
    ]);
};

const normalizePromptText = (value: string): string => {
    return value
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
};
