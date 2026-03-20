import { ollama, ollamaJobEmbeddingModel } from "@/common/ai/ollama";
import { projectJobTechnologies, type Job } from "./domain";

export type JobEmbedding = {
    job: Job;
    embedding: number[];
};

export const embedJobAsync = async (job: Job): Promise<JobEmbedding> => {
    const input = buildJobEmbeddingText(job);
    const response = await ollama.embed({
        model: ollamaJobEmbeddingModel,
        input,
    });
    const embedding = response.embeddings[0] ?? [];

    return {
        job,
        embedding,
    };
};

export const embedJobsAsync = async (jobs: Job[]): Promise<JobEmbedding[]> => {
    const results: JobEmbedding[] = [];

    for (const job of jobs) {
        const embeddedJob = await embedJobAsync(job);
        results.push(embeddedJob);
    }

    return results;
};

export const buildJobEmbeddingText = (job: Job): string => {
    const sections = [
        `Title: ${job.title}`,
        job.company ? `Company: ${job.company}` : undefined,
        buildWorkArrangementSection(job),
        buildEmploymentSection(job),
        job.seniority?.length
            ? `Seniority: ${job.seniority.join(", ")}`
            : undefined,
        job.stackFocus ? `Stack focus: ${job.stackFocus}` : undefined,
        job.authorization ? `Authorization: ${job.authorization}` : undefined,
        buildSalarySection(job),
        buildListSection(
            "Programming languages",
            job.programmingLanguages,
        ),
        buildListSection(
            "Frameworks, libraries, and runtimes",
            job.frameworksLibraries,
        ),
        buildListSection("Developer tools", job.developerTools),
        buildListSection("Cloud providers", job.cloudProviders),
        buildListSection("Database technologies", job.databaseTechnologies),
        buildListSection(
            "Hardware technologies",
            job.hardwareTechnologies,
        ),
        buildListSection("All technologies", projectJobTechnologies(job)),
        buildListSection("Benefits", job.benefits),
        buildListSection("Qualifications", job.qualifications),
        job.experience ? `Experience: ${job.experience}` : undefined,
        `Description: ${job.description}`,
    ].filter(isDefined);

    return sections.join("\n");
};

const buildWorkArrangementSection = (job: Job): string | undefined => {
    const parts = [
        job.workArrangement.type
            ? `Type: ${job.workArrangement.type}`
            : undefined,
        job.workArrangement.location
            ? `Location: ${job.workArrangement.location}`
            : undefined,
    ].filter(isDefined);

    if (parts.length === 0) {
        return undefined;
    }

    return `Work arrangement: ${parts.join(", ")}`;
};

const buildEmploymentSection = (job: Job): string | undefined => {
    const parts = [
        job.employment.type ? `Type: ${job.employment.type.kind}` : undefined,
        job.employment.schedule
            ? `Schedule: ${job.employment.schedule}`
            : undefined,
        job.employment.type?.kind === "contract"
            ? `IR35: ${job.employment.type.ir35Status}`
            : undefined,
        job.employment.type?.kind === "contract" && job.employment.type.duration
            ? `Duration: ${job.employment.type.duration}`
            : undefined,
    ].filter(isDefined);

    if (parts.length === 0) {
        return undefined;
    }

    return `Employment: ${parts.join(", ")}`;
};

const buildSalarySection = (job: Job): string | undefined => {
    if (!job.salary) {
        return undefined;
    }

    return job.salary.kind === "exact"
        ? `Salary: ${job.salary.value} ${job.salary.currency} ${job.salary.interval}`
        : `Salary: ${job.salary.min}-${job.salary.max} ${job.salary.currency} ${job.salary.interval}`;
};

const buildListSection = (
    label: string,
    values?: string[],
): string | undefined => {
    if (!values || values.length === 0) {
        return undefined;
    }

    return `${label}: ${values.join(", ")}`;
};

const isDefined = <T>(value: T | undefined): value is T => value !== undefined;
