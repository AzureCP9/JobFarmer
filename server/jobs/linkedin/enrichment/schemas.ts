import z from "zod";

const ArrayStringFieldSchema = z.array(z.string()).catch([]);
const RoleSenioritySchema = z.enum([
    "junior",
    "mid",
    "senior",
    "staff",
    "principal",
]);
const RoleSeniorityArrayRuntimeSchema = z
    .array(RoleSenioritySchema)
    .transform((values) => Array.from(new Set(values)))
    .optional();

const SalaryIntervalSchema = z.enum(["hourly", "weekly", "monthly", "yearly"]);
const StackFocusSchema = z.enum([
    "frontend",
    "full-stack",
    "backend",
    "embedded",
    "integration",
    "security",
    "data",
    "cloud",
]);

export const LinkedInJobSalaryEnrichmentRuntimeSchema = z
    .discriminatedUnion("kind", [
        z.object({
            kind: z.literal("exact"),
            value: z.number().nonnegative(),
            currency: z.string(),
            interval: SalaryIntervalSchema,
        }),
        z.object({
            kind: z.literal("range"),
            min: z.number().nonnegative(),
            max: z.number().nonnegative(),
            currency: z.string(),
            interval: SalaryIntervalSchema,
        }),
    ])
    .optional();

export const LinkedInJobEnrichmentRuntimeSchema = z.object({
    company: z.string().optional(),
    authorization: z.string().optional(),
    employment: z
        .discriminatedUnion("kind", [
            z.object({
                kind: z.literal("permanent"),
            }),
            z.object({
                kind: z.literal("contract"),
                ir35Status: z.enum(["inside", "outside", "unknown"]).optional(),
                duration: z.string().optional(),
            }),
            z.object({
                kind: z.literal("temporary"),
                duration: z.string().optional(),
            }),
        ])
        .optional(),
    salary: LinkedInJobSalaryEnrichmentRuntimeSchema,
    seniority: RoleSeniorityArrayRuntimeSchema,
    submissionDeadline: z.string().optional(),
    programmingLanguages: ArrayStringFieldSchema,
    frameworksLibraries: ArrayStringFieldSchema,
    developerTools: ArrayStringFieldSchema,
    cloudProviders: ArrayStringFieldSchema,
    databaseTechnologies: ArrayStringFieldSchema,
    hardwareTechnologies: ArrayStringFieldSchema,
    stackFocus: StackFocusSchema.optional(),
    benefits: ArrayStringFieldSchema,
    qualifications: z.array(z.string()).optional(),
    experience: z.string().optional(),
});

const nullable = (schema: Record<string, unknown>): Record<string, unknown> => {
    return {
        anyOf: [schema, { type: "null" }],
    };
};

export const linkedInJobEnrichmentStructuredOutputSchema: Record<
    string,
    unknown
> = {
    type: "object",
    additionalProperties: false,
    properties: {
        company: nullable({ type: "string" }),
        authorization: nullable({ type: "string" }),
        employment: nullable({
            type: "object",
            additionalProperties: false,
            properties: {
                kind: {
                    type: "string",
                    enum: ["permanent", "contract", "temporary"],
                },
                ir35Status: nullable({
                    type: "string",
                    enum: ["inside", "outside", "unknown"],
                }),
                duration: nullable({ type: "string" }),
            },
            required: ["kind", "ir35Status", "duration"],
        }),
        salary: nullable({
            type: "object",
            additionalProperties: false,
            properties: {
                kind: {
                    type: "string",
                    enum: ["exact", "range"],
                },
                value: nullable({ type: "number" }),
                min: nullable({ type: "number" }),
                max: nullable({ type: "number" }),
                currency: nullable({ type: "string" }),
                interval: nullable({
                    type: "string",
                    enum: ["hourly", "weekly", "monthly", "yearly"],
                }),
            },
            required: ["kind", "value", "min", "max", "currency", "interval"],
        }),
        seniority: nullable({
            type: "array",
            items: {
                type: "string",
                enum: ["junior", "mid", "senior", "staff", "principal"],
            },
        }),
        submissionDeadline: nullable({ type: "string" }),
        programmingLanguages: {
            type: "array",
            items: { type: "string" },
        },
        frameworksLibraries: {
            type: "array",
            items: { type: "string" },
        },
        developerTools: {
            type: "array",
            items: { type: "string" },
        },
        cloudProviders: {
            type: "array",
            items: { type: "string" },
        },
        databaseTechnologies: {
            type: "array",
            items: { type: "string" },
        },
        hardwareTechnologies: {
            type: "array",
            items: { type: "string" },
        },
        stackFocus: nullable({
            type: "string",
            enum: [
                "frontend",
                "full-stack",
                "backend",
                "embedded",
                "integration",
                "security",
                "data",
                "cloud",
            ],
        }),
        benefits: {
            type: "array",
            items: { type: "string" },
        },
        qualifications: nullable({
            type: "array",
            items: { type: "string" },
        }),
        experience: nullable({ type: "string" }),
    },
    required: [
        "company",
        "authorization",
        "employment",
        "salary",
        "seniority",
        "submissionDeadline",
        "programmingLanguages",
        "frameworksLibraries",
        "developerTools",
        "cloudProviders",
        "databaseTechnologies",
        "hardwareTechnologies",
        "stackFocus",
        "benefits",
        "qualifications",
        "experience",
    ],
};

export const linkedInJobEnrichmentPromptSchema = `
{
  "company"?: string,
  "authorization"?: string,
  "employment"?: { "kind": "permanent" }
    | { "kind": "contract", "ir35Status"?: "inside" | "outside" | "unknown", "duration"?: string }
    | { "kind": "temporary", "duration"?: string },
  "salary"?: { "kind": "exact", "value": number, "currency": string, "interval": "hourly" | "weekly" | "monthly" | "yearly" }
    | { "kind": "range", "min": number, "max": number, "currency": string, "interval": "hourly" | "weekly" | "monthly" | "yearly" },
  "seniority"?: ("junior" | "mid" | "senior" | "staff" | "principal")[],
  "submissionDeadline"?: string,
  "programmingLanguages": string[],
  "frameworksLibraries": string[],
  "developerTools": string[],
  "cloudProviders": string[],
  "databaseTechnologies": string[],
  "hardwareTechnologies": string[],
  "stackFocus"?: "frontend" | "full-stack" | "backend" | "embedded" | "integration" | "security" | "data" | "cloud",
  "benefits": string[],
  "qualifications"?: string[],
  "experience"?: string
}
`.trim();
