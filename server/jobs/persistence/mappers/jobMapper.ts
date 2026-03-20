import {
    fromAbsoluteUrlDb,
    fromCurrencyCodeDb,
    fromNonEmptyStringDb,
    toAbsoluteUrlDb,
    toCurrencyCodeDb,
    toNonEmptyStringDb,
} from "@/common/persistence/converters";
import { err, ok, type Result } from "neverthrow";
import type {
    CompanyName,
    ContractEmployment,
    CreateJobInput,
    CreateSalaryInput,
    Employment,
    EmploymentSchedule,
    EmploymentType,
    IR35Status,
    Job,
    JobSource,
    JobStatus,
    PermanentEmployment,
    RoleSeniority,
    StackFocus,
    TemporaryEmployment,
    WorkLocationType,
} from "../../domain";
import { tryCreateJob } from "../../domain";
import type { JobValidationError } from "../../domain";
import type { JobDbInsert, JobDbRead } from "../entities/jobDb";

export const mapJobToJobDbInsert = (
    job: Job,
): Omit<JobDbInsert, "sourceSnapshot"> => ({
    id: toNonEmptyStringDb(job.id),
    externalId: toNonEmptyStringDb(job.externalId),
    source: job.source,
    url: toAbsoluteUrlDb(job.url),
    status: job.status,
    title: toNonEmptyStringDb(job.title),
    company: job.company ? toNonEmptyStringDb(job.company) : null,
    description: toNonEmptyStringDb(job.description),
    workArrangementType: job.workArrangement.type ?? null,
    workArrangementLocation: job.workArrangement.location ?? null,
    authorization: job.authorization ?? null,
    employmentKind: job.employment.type?.kind ?? null,
    employmentSchedule: job.employment.schedule ?? null,
    employmentIr35Status:
        job.employment.type?.kind === "contract"
            ? (job.employment.type.ir35Status ?? null)
            : null,
    employmentDuration:
        job.employment.type?.kind === "contract" ||
        job.employment.type?.kind === "temporary"
            ? (job.employment.type.duration ?? null)
            : null,
    salaryKind: job.salary?.kind ?? null,
    salaryMin: job.salary?.kind === "range" ? job.salary.min : null,
    salaryMax: job.salary?.kind === "range" ? job.salary.max : null,
    salaryValue: job.salary?.kind === "exact" ? job.salary.value : null,
    salaryCurrency: job.salary ? toCurrencyCodeDb(job.salary.currency) : null,
    salaryInterval: job.salary?.interval ?? null,
    seniority: job.seniority ?? null,
    submissionDeadline: job.submissionDeadline ?? null,
    postedAt: job.postedAt,
    programmingLanguages: job.programmingLanguages,
    frameworksLibraries: job.frameworksLibraries,
    developerTools: job.developerTools,
    cloudProviders: job.cloudProviders,
    databaseTechnologies: job.databaseTechnologies,
    hardwareTechnologies: job.hardwareTechnologies,
    stackFocus: job.stackFocus ?? null,
    benefits: job.benefits,
    qualifications: job.qualifications ?? null,
    experience: job.experience ?? null,
});

export const tryMapJobDbReadToJob = (
    jobDb: JobDbRead,
): Result<Job, JobValidationError[]> => {
    try {
        const source = assertMapJobSource(jobDb.source);
        const status = assertMapJobStatus(jobDb.status);
        const seniority = assertMapRoleSeniority(jobDb.seniority);
        const stackFocus = assertMapStackFocus(jobDb.stackFocus);
        const workArrangementType = assertMapWorkLocationType(
            jobDb.workArrangementType,
        );
        const employment = assertMapEmployment(jobDb);
        const salary = assertMapSalary(jobDb);

        if (
            jobDb.submissionDeadline &&
            Number.isNaN(jobDb.submissionDeadline.getTime())
        ) {
            throw new Error("submissionDeadline must be a valid date");
        }

        if (Number.isNaN(jobDb.postedAt.getTime())) {
            throw new Error("postedAt must be a valid date");
        }

        const createJobInput: CreateJobInput = {
            id: toNonEmptyStringDb(fromNonEmptyStringDb(jobDb.id)),
            externalId: toNonEmptyStringDb(fromNonEmptyStringDb(jobDb.externalId)),
            source,
            url: toAbsoluteUrlDb(fromAbsoluteUrlDb(jobDb.url)),
            status,
            title: toNonEmptyStringDb(fromNonEmptyStringDb(jobDb.title)),
            description: toNonEmptyStringDb(fromNonEmptyStringDb(jobDb.description)),
            workArrangement: buildWorkArrangement(
                workArrangementType,
                jobDb.workArrangementLocation,
            ),
            employment,
            postedAt: jobDb.postedAt,
            programmingLanguages: jobDb.programmingLanguages,
            frameworksLibraries: jobDb.frameworksLibraries,
            developerTools: jobDb.developerTools,
            cloudProviders: jobDb.cloudProviders,
            databaseTechnologies: jobDb.databaseTechnologies,
            hardwareTechnologies: jobDb.hardwareTechnologies,
            benefits: jobDb.benefits,
            ...(jobDb.company
                ? { company: toNonEmptyStringDb(fromNonEmptyStringDb(jobDb.company)) }
                : {}),
            ...(jobDb.authorization ? { authorization: jobDb.authorization } : {}),
            ...(salary ? { salary } : {}),
            ...(seniority ? { seniority } : {}),
            ...(jobDb.submissionDeadline
                ? { submissionDeadline: jobDb.submissionDeadline }
                : {}),
            ...(stackFocus ? { stackFocus } : {}),
            ...(jobDb.qualifications ? { qualifications: jobDb.qualifications } : {}),
            ...(jobDb.experience ? { experience: jobDb.experience } : {}),
        };

        return tryCreateJob(createJobInput);
    } catch (error) {
        return err([
            {
                field: "jobDb",
                message:
                    error instanceof Error ? error.message : "Invalid job DB row",
            },
        ]);
    }
};

const assertMapJobSource = (source: string): JobSource => {
    if (source !== "linkedin") {
        throw new Error(`Unsupported job source: ${source}`);
    }

    return source;
};

const assertMapJobStatus = (status: string): JobStatus => {
    if (status !== "open" && status !== "closed") {
        throw new Error(`Unsupported job status: ${status}`);
    }

    return status;
};

const assertMapRoleSeniority = (
    seniority: string[] | null,
): RoleSeniority[] | undefined => {
    if (seniority === null) {
        return undefined;
    }

    const orderedSeniorities: RoleSeniority[] = [
        "junior",
        "mid",
        "senior",
        "staff",
        "principal",
    ];
    const uniqueSeniorities = Array.from(new Set(seniority));

    for (const value of uniqueSeniorities) {
        if (!orderedSeniorities.includes(value as RoleSeniority)) {
            throw new Error(`Unsupported seniority: ${value}`);
        }
    }

    return orderedSeniorities.filter((value) =>
        uniqueSeniorities.includes(value),
    );
};

const assertMapStackFocus = (
    stackFocus: string | null,
): StackFocus | undefined => {
    if (stackFocus === null) {
        return undefined;
    }

    if (
        stackFocus === "frontend" ||
        stackFocus === "full-stack" ||
        stackFocus === "backend" ||
        stackFocus === "embedded" ||
        stackFocus === "integration" ||
        stackFocus === "security" ||
        stackFocus === "data" ||
        stackFocus === "cloud"
    ) {
        return stackFocus;
    }

    throw new Error(`Unsupported stackFocus: ${stackFocus}`);
};

const assertMapWorkLocationType = (
    workLocationType: string | null,
): WorkLocationType | undefined => {
    if (workLocationType === null) {
        return undefined;
    }

    if (
        workLocationType === "remote" ||
        workLocationType === "hybrid" ||
        workLocationType === "on-site"
    ) {
        return workLocationType;
    }

    throw new Error(`Unsupported work arrangement type: ${workLocationType}`);
};

const assertMapEmploymentSchedule = (
    employmentSchedule: string | null,
): EmploymentSchedule | undefined => {
    if (employmentSchedule === null) {
        return undefined;
    }

    if (
        employmentSchedule === "full-time" ||
        employmentSchedule === "part-time"
    ) {
        return employmentSchedule;
    }

    throw new Error(`Unsupported employment schedule: ${employmentSchedule}`);
};

const assertMapEmploymentType = (
    jobDb: JobDbRead,
): EmploymentType | undefined => {
    if (jobDb.employmentKind === null) {
        return undefined;
    }

    if (jobDb.employmentKind === "permanent") {
        const employment: PermanentEmployment = { kind: "permanent" };
        return employment;
    }

    if (jobDb.employmentKind === "contract") {
        if (
            jobDb.employmentIr35Status !== null &&
            jobDb.employmentIr35Status !== "inside" &&
            jobDb.employmentIr35Status !== "outside" &&
            jobDb.employmentIr35Status !== "unknown"
        ) {
            throw new Error(
                `Unsupported IR35 status: ${jobDb.employmentIr35Status}`,
            );
        }

        const employment: ContractEmployment = {
            kind: "contract",
            ...(jobDb.employmentIr35Status
                ? {
                      ir35Status: jobDb.employmentIr35Status as IR35Status,
                  }
                : {}),
            ...(jobDb.employmentDuration
                ? { duration: jobDb.employmentDuration }
                : {}),
        };

        return employment;
    }

    if (jobDb.employmentKind === "temporary") {
        const employment: TemporaryEmployment = {
            kind: "temporary",
            ...(jobDb.employmentDuration
                ? { duration: jobDb.employmentDuration }
                : {}),
        };

        return employment;
    }

    throw new Error(`Unsupported employment kind: ${jobDb.employmentKind}`);
};

const assertMapEmployment = (jobDb: JobDbRead): Employment =>
    buildEmployment(
        assertMapEmploymentType(jobDb),
        assertMapEmploymentSchedule(jobDb.employmentSchedule),
    );

const assertMapSalary = (
    jobDb: JobDbRead,
): CreateSalaryInput | undefined => {
    if (jobDb.salaryKind === null) {
        return undefined;
    }

    if (jobDb.salaryCurrency === null) {
        throw new Error("salary.currency is required");
    }

    if (jobDb.salaryKind === "exact") {
        const interval = assertMapSalaryInterval(jobDb.salaryInterval);

        if (jobDb.salaryValue === null) {
            throw new Error("salary.value is required");
        }

        fromCurrencyCodeDb(jobDb.salaryCurrency);

        return {
            kind: "exact",
            value: jobDb.salaryValue,
            currency: jobDb.salaryCurrency,
            interval,
        };
    }

    if (jobDb.salaryKind === "range") {
        const interval = assertMapSalaryInterval(jobDb.salaryInterval);

        if (jobDb.salaryMin === null) {
            throw new Error("salary.min is required");
        }

        if (jobDb.salaryMax === null) {
            throw new Error("salary.max is required");
        }

        fromCurrencyCodeDb(jobDb.salaryCurrency);

        return {
            kind: "range",
            min: jobDb.salaryMin,
            max: jobDb.salaryMax,
            currency: jobDb.salaryCurrency,
            interval,
        };
    }

    throw new Error(`Unsupported salary kind: ${jobDb.salaryKind}`);
};

const assertMapSalaryInterval = (
    salaryInterval: string | null,
): CreateSalaryInput["interval"] => {
    if (
        salaryInterval === "hourly" ||
        salaryInterval === "weekly" ||
        salaryInterval === "monthly" ||
        salaryInterval === "yearly"
    ) {
        return salaryInterval;
    }

    throw new Error(`Unsupported salary interval: ${salaryInterval}`);
};

const buildWorkArrangement = (
    type: WorkLocationType | undefined,
    location: string | null,
) => ({
    ...(type ? { type } : {}),
    ...(location ? { location } : {}),
});

const buildEmployment = (
    type: EmploymentType | undefined,
    schedule: EmploymentSchedule | undefined,
): Employment => ({
    ...(type ? { type } : {}),
    ...(schedule ? { schedule } : {}),
});
