import type {
    CloudProvider,
    CreateSalaryInput,
    DatabaseTechnology,
    DeveloperTool,
    FrameworkLibrary,
    HardwareTechnology,
    IR35Status,
    JobBenefit,
    JobExperience,
    ProgrammingLanguage,
    Qualification,
    RoleSeniority,
    StackFocus,
    WorkAuthorization,
} from "../../domain";
import type { LinkedInJob } from "../linkedinJob";

export interface LinkedInJobEnrichment {
    company?: string;
    authorization?: WorkAuthorization;
    employment?: LinkedInJobEmploymentEnrichment;
    salary?: CreateSalaryInput;
    seniority?: RoleSeniority[];
    submissionDeadline?: string;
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

export type LinkedInJobEmploymentEnrichment =
    | LinkedInJobPermanentEmploymentEnrichment
    | LinkedInJobContractEmploymentEnrichment
    | LinkedInJobTemporaryEmploymentEnrichment;

export interface LinkedInJobPermanentEmploymentEnrichment {
    kind: "permanent";
}

export interface LinkedInJobContractEmploymentEnrichment {
    kind: "contract";
    ir35Status?: IR35Status;
    duration?: string;
}

export interface LinkedInJobTemporaryEmploymentEnrichment {
    kind: "temporary";
    duration?: string;
}

export interface EnrichedLinkedInJob {
    linkedInJob: LinkedInJob;
    enrichment: LinkedInJobEnrichment;
}

export interface LinkedInJobEnrichmentStreamUpdate {
    index: number;
    total: number;
    job: LinkedInJob;
    content: string;
}
