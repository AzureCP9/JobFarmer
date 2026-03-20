export interface LinkedInJob {
    id: string;
    url: string;
    title: string;
    location?: string;
    postedAgo: string;
    employmentType?: LinkedInEmploymentType;
    employmentLocationType?: LinkedInLocationType;
    salary?: string;
    description: string;
}

export const LINKEDIN_LOCATION_TYPES = ["On-site", "Hybrid", "Remote"] as const;
export const LINKEDIN_EMPLOYMENT_TYPES = [
    "Full-time",
    "Part-time",
    "Contract",
    "Internship",
    "Temporary",
] as const;

export type LinkedInEmploymentType = (typeof LINKEDIN_EMPLOYMENT_TYPES)[number];

export type LinkedInLocationType = (typeof LINKEDIN_LOCATION_TYPES)[number];

export const areLinkedInJobsEquivalent = (
    left: LinkedInJob,
    right: LinkedInJob,
): boolean =>
    JSON.stringify(buildComparableLinkedInJobContent(left)) ===
    JSON.stringify(buildComparableLinkedInJobContent(right));

const buildComparableLinkedInJobContent = (job: LinkedInJob) => ({
    title: job.title,
    location: job.location ?? null,
    employmentType: job.employmentType ?? null,
    employmentLocationType: job.employmentLocationType ?? null,
    salary: job.salary ?? null,
    description: job.description,
});
