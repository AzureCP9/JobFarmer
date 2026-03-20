import {
    createJobId,
    tryCreateJob,
    type CreateJobInput,
    type CreateSalaryInput,
    type ContractEmployment,
    type Employment,
    type Job,
    type PermanentEmployment,
    type TemporaryEmployment,
    type WorkArrangement,
    type WorkLocationType,
} from "../domain";
import type { LinkedInJob } from "./linkedinJob";
import type {
    LinkedInJobNormalized,
    NormalizedLinkedInJob,
} from "./normalization";

export const mapEnrichedLinkedInJobToJob = (
    normalizedLinkedInJob: NormalizedLinkedInJob,
    now: Date = new Date(),
): Job => {
    const { linkedInJob, normalized } = normalizedLinkedInJob;
    const postedAt = parseLinkedInPostedAgo(linkedInJob.postedAgo, now);
    const workArrangement = mapLinkedInWorkArrangement(linkedInJob);
    const employment = mapLinkedInEmployment(linkedInJob, normalized);
    const salary =
        tryParseLinkedInSalary(linkedInJob.salary) ?? normalized.salary;
    const submissionDeadline = normalized.submissionDeadline
        ? new Date(normalized.submissionDeadline)
        : undefined;
    const id = createJobId();

    const jobInput: CreateJobInput = {
        id,
        externalId: linkedInJob.id,
        source: "linkedin",
        url: linkedInJob.url,
        status: "open",
        title: linkedInJob.title,
        description: linkedInJob.description,
        workArrangement,
        employment,
        postedAt,
        programmingLanguages: normalized.programmingLanguages,
        frameworksLibraries: normalized.frameworksLibraries,
        developerTools: normalized.developerTools,
        cloudProviders: normalized.cloudProviders,
        databaseTechnologies: normalized.databaseTechnologies,
        hardwareTechnologies: normalized.hardwareTechnologies,
        benefits: normalized.benefits,
        ...(normalized.company ? { company: normalized.company } : {}),
        ...(normalized.authorization
            ? { authorization: normalized.authorization }
            : {}),
        ...(salary ? { salary } : {}),
        ...(normalized.seniority ? { seniority: normalized.seniority } : {}),
        ...(submissionDeadline && !Number.isNaN(submissionDeadline.getTime())
            ? { submissionDeadline }
            : {}),
        ...(normalized.stackFocus ? { stackFocus: normalized.stackFocus } : {}),
        ...(normalized.qualifications
            ? { qualifications: normalized.qualifications }
            : {}),
        ...(normalized.experience ? { experience: normalized.experience } : {}),
    };

    const jobResult = tryCreateJob(jobInput);

    if (jobResult.isErr()) {
        throw new Error(
            `Job validation failed for LinkedIn job ${linkedInJob.id}: ${jobResult.error
                .map((error) => `${error.field} ${error.message}`)
                .join(", ")}`,
        );
    }

    return jobResult.value;
};

export const mapNormalizedLinkedInJobsToJobs = (
    normalizedLinkedInJobs: NormalizedLinkedInJob[],
    now: Date = new Date(),
): Job[] =>
    normalizedLinkedInJobs.map((normalizedLinkedInJob) =>
        mapEnrichedLinkedInJobToJob(normalizedLinkedInJob, now),
    );

const parseLinkedInPostedAgo = (postedAgo: string, now: Date): Date => {
    const normalized = postedAgo.trim().toLowerCase();
    const match = /(\d+)\s+(minute|hour|day|week|month|year)s?\s+ago/.exec(
        normalized,
    );

    if (!match) {
        throw new Error(`Unsupported LinkedIn postedAgo value: ${postedAgo}`);
    }

    const value = Number(match[1]);
    const unit = match[2];

    if (Number.isNaN(value)) {
        throw new Error(`Invalid LinkedIn postedAgo value: ${postedAgo}`);
    }

    const postedAt = new Date(now);

    switch (unit) {
        case "minute":
            postedAt.setMinutes(postedAt.getMinutes() - value);
            return postedAt;
        case "hour":
            postedAt.setHours(postedAt.getHours() - value);
            return postedAt;
        case "day":
            postedAt.setDate(postedAt.getDate() - value);
            return postedAt;
        case "week":
            postedAt.setDate(postedAt.getDate() - value * 7);
            return postedAt;
        case "month":
            postedAt.setMonth(postedAt.getMonth() - value);
            return postedAt;
        case "year":
            postedAt.setFullYear(postedAt.getFullYear() - value);
            return postedAt;
        default:
            throw new Error(`Unsupported LinkedIn postedAgo unit: ${unit}`);
    }
};

const mapLinkedInWorkArrangement = (
    linkedInJob: LinkedInJob,
): WorkArrangement => {
    const type = mapLinkedInLocationType(linkedInJob.employmentLocationType);

    return {
        ...(type ? { type } : {}),
        ...(linkedInJob.location ? { location: linkedInJob.location } : {}),
    };
};

const mapLinkedInLocationType = (
    value?: LinkedInJob["employmentLocationType"],
): WorkLocationType | undefined => {
    switch (value) {
        case "Remote":
            return "remote";
        case "Hybrid":
            return "hybrid";
        case "On-site":
            return "on-site";
        default:
            return undefined;
    }
};

const mapLinkedInEmployment = (
    linkedInJob: LinkedInJob,
    normalized: LinkedInJobNormalized,
): Employment => {
    const schedule =
        linkedInJob.employmentType === "Full-time"
            ? "full-time"
            : linkedInJob.employmentType === "Part-time"
              ? "part-time"
              : undefined;

    const type =
        linkedInJob.employmentType === "Full-time" ||
        linkedInJob.employmentType === "Part-time"
            ? mapPermanentEmployment()
            : linkedInJob.employmentType === "Contract"
              ? mapContractEmployment(normalized)
              : linkedInJob.employmentType === "Temporary"
                ? mapTemporaryEmployment(normalized)
                : normalized.employment?.kind === "permanent"
                  ? mapPermanentEmployment()
                  : normalized.employment?.kind === "contract"
                    ? mapContractEmployment(normalized)
                    : normalized.employment?.kind === "temporary"
                      ? mapTemporaryEmployment(normalized)
                      : undefined;

    return {
        ...(type ? { type } : {}),
        ...(schedule ? { schedule } : {}),
    };
};

const mapPermanentEmployment = (): PermanentEmployment => ({
    kind: "permanent",
});

const mapContractEmployment = (
    normalized: LinkedInJobNormalized,
): ContractEmployment => ({
    kind: "contract",
    ...(normalized.employment?.kind === "contract" &&
    normalized.employment.ir35Status
        ? { ir35Status: normalized.employment.ir35Status }
        : {}),
    ...(normalized.employment?.kind === "contract" &&
    normalized.employment.duration
        ? { duration: normalized.employment.duration }
        : {}),
});

const mapTemporaryEmployment = (
    normalized: LinkedInJobNormalized,
): TemporaryEmployment => ({
    kind: "temporary",
    ...(normalized.employment?.kind === "temporary" &&
    normalized.employment.duration
        ? { duration: normalized.employment.duration }
        : {}),
});

const tryParseLinkedInSalary = (
    salaryText?: string,
): CreateSalaryInput | undefined => {
    if (!salaryText) {
        return undefined;
    }

    const normalized = salaryText.trim();
    const currency = inferCurrencyCode(normalized);
    const interval = inferSalaryInterval(normalized);

    if (!currency || !interval) {
        return undefined;
    }

    const numbers = Array.from(
        normalized.matchAll(/(\d+(?:\.\d+)?)\s*([kK])?/g),
        ([, rawValue, shorthand]) => {
            const numeric = Number(rawValue);
            return shorthand ? numeric * 1000 : numeric;
        },
    ).filter((value) => Number.isFinite(value) && value > 0);

    if (numbers.length === 0) {
        return undefined;
    }

    if (numbers.length >= 2) {
        const min = numbers[0]!;
        const max = numbers[1]!;
        return {
            kind: "range",
            min: Math.round(Math.min(min, max)),
            max: Math.round(Math.max(min, max)),
            currency,
            interval,
        };
    }

    return {
        kind: "exact",
        value: Math.round(numbers[0]!),
        currency,
        interval,
    };
};

const inferCurrencyCode = (value: string): string | undefined => {
    if (value.includes("£")) {
        return "GBP";
    }

    if (value.includes("$")) {
        return "USD";
    }

    if (value.includes("€")) {
        return "EUR";
    }

    return undefined;
};

const inferSalaryInterval = (
    value: string,
): CreateSalaryInput["interval"] | undefined => {
    const normalized = value.toLowerCase();

    if (
        normalized.includes("/yr") ||
        normalized.includes(" per year") ||
        normalized.includes(" yearly") ||
        normalized.includes(" per annum") ||
        normalized.includes("/year")
    ) {
        return "yearly";
    }

    if (
        normalized.includes("/hr") ||
        normalized.includes("/hour") ||
        normalized.includes(" per hour") ||
        normalized.includes(" hourly")
    ) {
        return "hourly";
    }

    if (
        normalized.includes("/mo") ||
        normalized.includes("/month") ||
        normalized.includes(" per month") ||
        normalized.includes(" monthly")
    ) {
        return "monthly";
    }

    if (
        normalized.includes("/wk") ||
        normalized.includes("/week") ||
        normalized.includes(" per week") ||
        normalized.includes(" weekly")
    ) {
        return "weekly";
    }

    return undefined;
};
