import {
    tryCreateNonEmptyString,
    type NonEmptyString,
} from "@/common/domain/values/primitives";
import {
    tryCreateAbsoluteUrl,
    type AbsoluteUrl,
} from "@/common/domain/values/web";
import { err, ok, type Result } from "neverthrow";
import type { CreateSalaryInput, Salary } from "./salary";
import { tryCreateSalary } from "./salary";
import type { JobValidationError } from "./validation";
import { v7 as uuidv7 } from "uuid";

export interface CreateJobInput {
    id: string;
    externalId: string;
    source: JobSource;
    url: string;
    status: JobStatus;
    title: string;
    company?: string;
    description: string;
    workArrangement: WorkArrangement;
    authorization?: WorkAuthorization;
    employment: Employment;
    salary?: CreateSalaryInput;
    seniority?: RoleSeniority[];
    submissionDeadline?: Date;
    postedAt: Date;
    programmingLanguages: ProgrammingLanguage[];
    frameworksLibraries: FrameworkLibrary[];
    developerTools: DeveloperTool[];
    cloudProviders: CloudProvider[];
    databaseTechnologies: DatabaseTechnology[];
    hardwareTechnologies: HardwareTechnology[];
    stackFocus?: StackFocus;
    benefits: JobBenefit[];
    qualifications?: Qualification[];
    experience?: JobExperience;
}

export interface Job extends Omit<
    CreateJobInput,
    "id" | "externalId" | "url" | "title" | "company" | "description" | "salary"
> {
    id: JobId;
    externalId: ExternalJobId;
    url: Url;
    title: JobTitle;
    company?: CompanyName;
    description: JobDescription;
    salary?: Salary;
}

export type JobId = NonEmptyString;
export type ExternalJobId = NonEmptyString;
export type JobSource = "linkedin";
export type Url = AbsoluteUrl;
export type JobStatus = "open" | "closed";
export type JobTitle = NonEmptyString;
export type CompanyName = NonEmptyString;
export type JobDescription = NonEmptyString;

export interface WorkArrangement {
    type?: WorkLocationType;
    location?: JobLocation;
}

export type WorkLocationType = "remote" | "hybrid" | "on-site";
export type JobLocation = string;

export interface Employment {
    type?: EmploymentType;
    schedule?: EmploymentSchedule;
}

export type EmploymentType =
    | PermanentEmployment
    | ContractEmployment
    | TemporaryEmployment;

export interface PermanentEmployment {
    kind: "permanent";
}

export interface ContractEmployment {
    kind: "contract";
    ir35Status?: IR35Status;
    duration?: string;
}

export interface TemporaryEmployment {
    kind: "temporary";
    duration?: string;
}

export type IR35Status = "inside" | "outside" | "unknown";

export type EmploymentSchedule = "full-time" | "part-time";

export type RoleSeniority = "junior" | "mid" | "senior" | "staff" | "principal";

export type WorkAuthorization = string;

export type ProgrammingLanguage = string;
export type FrameworkLibrary = string;
export type DeveloperTool = string;
export type CloudProvider = string;
export type DatabaseTechnology = string;
export type HardwareTechnology = string;

export type StackFocus =
    | "frontend"
    | "full-stack"
    | "backend"
    | "embedded"
    | "integration"
    | "security"
    | "data"
    | "cloud";

export type JobBenefit = string;

export type Qualification = string;

export type JobExperience = string;

export const projectJobTechnologies = (job: Pick<
    CreateJobInput,
    | "programmingLanguages"
    | "frameworksLibraries"
    | "developerTools"
    | "cloudProviders"
    | "databaseTechnologies"
    | "hardwareTechnologies"
>): string[] =>
    Array.from(
        new Set([
            ...job.programmingLanguages,
            ...job.frameworksLibraries,
            ...job.developerTools,
            ...job.cloudProviders,
            ...job.databaseTechnologies,
            ...job.hardwareTechnologies,
        ]),
    );

export const createJobId = (): JobId => {
    const id = uuidv7();
    return id as JobId;
};

export const tryCreateJob = (
    input: CreateJobInput,
): Result<Job, JobValidationError[]> => {
    const {
        id,
        externalId,
        url,
        title,
        company,
        description,
        salary,
        ...rest
    } = input;
    const idResult = tryCreateNonEmptyString(input.id).mapErr((message) => [
        { field: "id", message },
    ]);
    const externalIdResult = tryCreateNonEmptyString(input.externalId).mapErr(
        (message) => [{ field: "externalId", message }],
    );
    const urlResult = tryCreateAbsoluteUrl(input.url).mapErr((message) => [
        { field: "url", message },
    ]);
    const titleResult = tryCreateNonEmptyString(input.title).mapErr(
        (message) => [{ field: "title", message }],
    );
    const descriptionResult = tryCreateNonEmptyString(input.description).mapErr(
        (message) => [{ field: "description", message }],
    );
    const companyResult = input.company
        ? tryCreateNonEmptyString(input.company).mapErr((message) => [
              { field: "company", message },
          ])
        : undefined;
    const salaryResult = salary ? tryCreateSalary(salary) : undefined;

    const errors: JobValidationError[] = [
        ...resultErrors(idResult),
        ...resultErrors(externalIdResult),
        ...resultErrors(urlResult),
        ...resultErrors(titleResult),
        ...resultErrors(descriptionResult),
        ...(companyResult ? resultErrors(companyResult) : []),
        ...validateDate("postedAt", input.postedAt),
        ...(input.submissionDeadline
            ? validateDate("submissionDeadline", input.submissionDeadline)
            : []),
        ...(salaryResult ? resultErrors(salaryResult) : []),
    ];

    if (errors.length > 0) return err(errors);

    return ok({
        ...rest,
        id: idResult._unsafeUnwrap(),
        externalId: externalIdResult._unsafeUnwrap(),
        url: urlResult._unsafeUnwrap(),
        title: titleResult._unsafeUnwrap(),
        description: descriptionResult._unsafeUnwrap(),
        ...(companyResult ? { company: companyResult._unsafeUnwrap() } : {}),
        ...(salaryResult ? { salary: salaryResult._unsafeUnwrap() } : {}),
    });
};

const validateDate = (field: string, value: Date): JobValidationError[] =>
    Number.isNaN(value.getTime())
        ? [{ field, message: `${field} must be a valid date` }]
        : [];

const resultErrors = <T>(
    result: Result<T, JobValidationError[]>,
): JobValidationError[] => (result.isErr() ? result.error : []);
