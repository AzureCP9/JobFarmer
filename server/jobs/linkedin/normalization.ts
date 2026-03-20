import type { EnrichedLinkedInJob, LinkedInJobEnrichment } from "./enrichment";
import type { LinkedInJob } from "./linkedinJob";

export interface LinkedInJobNormalized {
    company?: string;
    authorization?: string;
    employment?: LinkedInJobEnrichment["employment"];
    salary?: LinkedInJobEnrichment["salary"];
    seniority?: LinkedInJobEnrichment["seniority"];
    submissionDeadline?: string;
    programmingLanguages: string[];
    frameworksLibraries: string[];
    developerTools: string[];
    cloudProviders: string[];
    databaseTechnologies: string[];
    hardwareTechnologies: string[];
    stackFocus?: LinkedInJobEnrichment["stackFocus"];
    benefits: string[];
    qualifications?: string[];
    experience?: string;
}

export interface NormalizedLinkedInJob {
    linkedInJob: LinkedInJob;
    normalized: LinkedInJobNormalized;
}

type NormalizableEmployment =
    | {
          kind: "permanent";
      }
    | {
          kind: "contract";
          ir35Status?: "inside" | "outside" | "unknown" | undefined;
          duration?: string | undefined;
      }
    | {
          kind: "temporary";
          duration?: string | undefined;
      };

type NormalizableSalary =
    | {
          kind: "exact";
          value: number;
          currency: string;
          interval: "hourly" | "weekly" | "monthly" | "yearly";
      }
    | {
          kind: "range";
          min: number;
          max: number;
          currency: string;
          interval: "hourly" | "weekly" | "monthly" | "yearly";
      };

type NormalizableLinkedInJobEnrichment = Omit<
    LinkedInJobEnrichment,
    | "company"
    | "authorization"
    | "employment"
    | "salary"
    | "seniority"
    | "submissionDeadline"
    | "stackFocus"
    | "qualifications"
    | "experience"
> & {
    company?: string | undefined;
    authorization?: string | undefined;
    employment?: NormalizableEmployment | undefined;
    salary?: NormalizableSalary | undefined;
    seniority?: LinkedInJobEnrichment["seniority"] | undefined;
    submissionDeadline?: string | undefined;
    stackFocus?: LinkedInJobEnrichment["stackFocus"] | undefined;
    qualifications?: string[] | undefined;
    experience?: string | undefined;
};

const placeholderValues = new Set([
    "",
    "n/a",
    "na",
    "none",
    "not applicable",
    "not specified",
    "not provided",
    "not available",
    "unknown",
    "confidential",
    "confidential client",
]);

const programmingLanguageAliases = new Map<string, string>([
    ["javascript", "JavaScript"],
    ["js", "JavaScript"],
    ["typescript", "TypeScript"],
    ["ts", "TypeScript"],
    ["python", "Python"],
    ["java", "Java"],
    ["c#", "C#"],
    ["csharp", "C#"],
    ["c++", "C++"],
    ["php", "PHP"],
    [".net", ".NET"],
    ["dotnet", ".NET"],
]);

const frameworkLibraryAliases = new Map<string, string>([
    ["react", "React"],
    ["reactjs", "React"],
    ["react.js", "React"],
    ["angular", "Angular"],
    ["vue", "Vue"],
    ["vue.js", "Vue"],
    ["node", "Node.js"],
    ["nodejs", "Node.js"],
    ["node.js", "Node.js"],
    ["next", "Next.js"],
    ["nextjs", "Next.js"],
    ["next.js", "Next.js"],
    ["express", "Express"],
    ["expressjs", "Express"],
    ["express.js", "Express"],
    ["fastapi", "FastAPI"],
    ["redux toolkit", "Redux Toolkit"],
    ["tailwind", "Tailwind CSS"],
    ["tailwindcss", "Tailwind CSS"],
    ["tailwind css", "Tailwind CSS"],
    ["sequelize", "Sequelize"],
    [".net", ".NET"],
    [".net 8", ".NET"],
    [".net 10", ".NET"],
    [".net 8/10", ".NET"],
    ["dotnet", ".NET"],
    ["c#/.net", ".NET"],
]);

const developerToolAliases = new Map<string, string>([
    ["github", "GitHub"],
    ["github actions", "GitHub Actions"],
    ["git hub actions", "GitHub Actions"],
    ["git", "Git"],
    ["docker", "Docker"],
    ["terraform", "Terraform"],
    ["copilot", "Copilot"],
    ["github copilot", "Copilot"],
    ["cursor", "Cursor"],
    ["claude ai", "Claude AI"],
    ["claude code", "Claude Code"],
    ["codex", "Codex"],
]);

const cloudProviderAliases = new Map<string, string>([
    ["aws", "AWS"],
    ["amazon web services", "AWS"],
    ["azure", "Azure"],
    ["gcp", "GCP"],
    ["google cloud", "GCP"],
    ["google cloud platform", "GCP"],
]);

const databaseTechnologyAliases = new Map<string, string>([
    ["sql", "SQL"],
    ["mysql", "MySQL"],
    ["postgres", "PostgreSQL"],
    ["postgresql", "PostgreSQL"],
    ["sql server", "SQL Server"],
    ["nosql", "NoSQL"],
    ["relational database", "Relational Database"],
]);

const hardwareTechnologyAliases = new Map<string, string>([
    ["fpga", "FPGA"],
    ["microprocessor", "Microprocessor"],
    ["microprocessors", "Microprocessors"],
    ["microcontroller", "Microcontroller"],
    ["microcontrollers", "Microcontrollers"],
    ["plc", "PLC"],
    ["plcs", "PLCs"],
]);

export function normalizeLinkedInJobEnrichment(
    enrichment: NormalizableLinkedInJobEnrichment,
    linkedInJob?: LinkedInJob,
): LinkedInJobNormalized {
    const company = normalizeCompany(enrichment.company, linkedInJob);
    const authorization = normalizeOptionalScalar(enrichment.authorization);
    const employment = normalizeEmployment(enrichment.employment);
    const salary = normalizeSalary(enrichment.salary);
    const submissionDeadline = normalizeOptionalScalar(
        enrichment.submissionDeadline,
    );
    const experience = normalizeOptionalScalar(enrichment.experience);

    return {
        ...(company ? { company } : {}),
        ...(authorization ? { authorization } : {}),
        ...(employment ? { employment } : {}),
        ...(salary ? { salary } : {}),
        ...(enrichment.seniority ? { seniority: enrichment.seniority } : {}),
        ...(submissionDeadline ? { submissionDeadline } : {}),
        programmingLanguages: normalizeArray(
            enrichment.programmingLanguages,
            programmingLanguageAliases,
        ),
        frameworksLibraries: normalizeArray(
            enrichment.frameworksLibraries,
            frameworkLibraryAliases,
        ),
        developerTools: normalizeArray(
            enrichment.developerTools,
            developerToolAliases,
        ),
        cloudProviders: normalizeArray(
            enrichment.cloudProviders,
            cloudProviderAliases,
        ),
        databaseTechnologies: normalizeArray(
            enrichment.databaseTechnologies,
            databaseTechnologyAliases,
        ),
        hardwareTechnologies: normalizeArray(
            enrichment.hardwareTechnologies,
            hardwareTechnologyAliases,
        ),
        benefits: normalizeFreeTextArray(enrichment.benefits),
        ...(enrichment.stackFocus ? { stackFocus: enrichment.stackFocus } : {}),
        ...(enrichment.qualifications
            ? { qualifications: normalizeFreeTextArray(enrichment.qualifications) }
            : {}),
        ...(experience ? { experience } : {}),
    };
}

export function normalizeEnrichedLinkedInJob(
    enrichedLinkedInJob: EnrichedLinkedInJob,
): NormalizedLinkedInJob {
    return {
        linkedInJob: enrichedLinkedInJob.linkedInJob,
        normalized: normalizeLinkedInJobEnrichment(
            enrichedLinkedInJob.enrichment,
            enrichedLinkedInJob.linkedInJob,
        ),
    };
}

export function normalizeEnrichedLinkedInJobs(
    enrichedLinkedInJobs: EnrichedLinkedInJob[],
): NormalizedLinkedInJob[] {
    return enrichedLinkedInJobs.map(normalizeEnrichedLinkedInJob);
}

function normalizeEmployment(
    employment?: NormalizableEmployment,
): LinkedInJobEnrichment["employment"] | undefined {
    if (!employment) {
        return undefined;
    }

    if (employment.kind === "permanent") {
        return { kind: "permanent" };
    }

    if (employment.kind === "temporary") {
        const duration = normalizeOptionalScalar(employment.duration);

        return {
            kind: "temporary",
            ...(duration ? { duration } : {}),
        };
    }

    const ir35Status = employment.ir35Status;
    const duration = normalizeOptionalScalar(employment.duration);

    return {
        kind: "contract",
        ...(ir35Status ? { ir35Status } : {}),
        ...(duration ? { duration } : {}),
    };
}

function normalizeSalary(
    salary?: NormalizableSalary,
): LinkedInJobEnrichment["salary"] | undefined {
    if (!salary) {
        return undefined;
    }

    if (salary.kind === "exact") {
        if (salary.value <= 0) {
            return undefined;
        }

        return {
            kind: "exact",
            value: salary.value,
            currency: salary.currency,
            interval: salary.interval,
        };
    }

    const positiveMin = salary.min > 0 ? salary.min : undefined;
    const positiveMax = salary.max > 0 ? salary.max : undefined;

    if (!positiveMin && !positiveMax) {
        return undefined;
    }

    if (!positiveMin && positiveMax) {
        return {
            kind: "exact",
            value: positiveMax,
            currency: salary.currency,
            interval: salary.interval,
        };
    }

    if (positiveMin && !positiveMax) {
        return {
            kind: "exact",
            value: positiveMin,
            currency: salary.currency,
            interval: salary.interval,
        };
    }

    const min = Math.min(positiveMin!, positiveMax!);
    const max = Math.max(positiveMin!, positiveMax!);

    if (min === max) {
        return {
            kind: "exact",
            value: min,
            currency: salary.currency,
            interval: salary.interval,
        };
    }

    return {
        kind: "range",
        min,
        max,
        currency: salary.currency,
        interval: salary.interval,
    };
}

function normalizeOptionalScalar(value?: string): string | undefined {
    if (!value) {
        return undefined;
    }

    const normalized = value.trim();

    if (!normalized || placeholderValues.has(normalized.toLowerCase())) {
        return undefined;
    }

    return normalized;
}

function normalizeCompany(
    value: string | undefined,
    linkedInJob?: LinkedInJob,
): string | undefined {
    const normalized = normalizeOptionalScalar(value);

    if (!normalized) {
        return undefined;
    }

    const companyLower = normalized.toLowerCase();

    if (
        companyLower === "remote" ||
        companyLower === "hybrid" ||
        companyLower === "on-site" ||
        companyLower === "onsite"
    ) {
        return undefined;
    }

    if (companyLower.startsWith("a ") || companyLower.startsWith("an ")) {
        return undefined;
    }

    const genericCompanyTerms = [
        "consultancy",
        "organization",
        "organisation",
        "company",
        "business",
        "firm",
        "client",
        "high-growth",
        "high growth",
        "ai-driven",
        "ai driven",
        "product business",
    ];

    if (genericCompanyTerms.some((term) => companyLower.includes(term))) {
        return undefined;
    }

    const recruiterTerms = [
        "recruit",
        "staffing",
        "talent",
        "resourcing",
        "headhunt",
        "search",
        "agency",
    ];

    if (recruiterTerms.some((term) => companyLower.includes(term))) {
        return undefined;
    }

    if (linkedInJob && areEquivalentLooseLabels(normalized, linkedInJob.title)) {
        return undefined;
    }

    return normalized;
}

function areEquivalentLooseLabels(left: string, right: string): boolean {
    return normalizeLooseLabel(left) === normalizeLooseLabel(right);
}

function normalizeLooseLabel(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function normalizeArray(
    values: string[],
    aliases: Map<string, string>,
): string[] {
    const normalizedValues = values
        .map((value) => normalizeAlias(value, aliases))
        .filter((value): value is string => Boolean(value));

    return dedupeCaseInsensitive(normalizedValues);
}

function normalizeFreeTextArray(values: string[]): string[] {
    return dedupeCaseInsensitive(
        values
            .map((value) => value.trim())
            .filter((value) => value.length > 0),
    );
}

function normalizeAlias(
    value: string,
    aliases: Map<string, string>,
): string | undefined {
    const trimmed = value.trim();

    if (!trimmed) {
        return undefined;
    }

    const canonical = aliases.get(trimmed.toLowerCase());
    return canonical ?? trimmed;
}

function dedupeCaseInsensitive(values: string[]): string[] {
    const seen = new Set<string>();
    const deduped: string[] = [];

    for (const value of values) {
        const key = value.toLowerCase();
        if (seen.has(key)) {
            continue;
        }

        seen.add(key);
        deduped.push(value);
    }

    return deduped;
}
