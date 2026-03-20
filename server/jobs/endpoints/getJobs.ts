import { sendAppErrors } from "@/common/http";
import { ollama, ollamaJobEmbeddingModel } from "@/common/ai/ollama";
import type { AppResult } from "@/common/results";
import { db } from "@/common/persistence/db";
import { jobEmbeddingsTable } from "@/jobs/persistence/schemas/jobEmbeddings";
import { jobsTable } from "@/jobs/persistence/schemas/jobs";
import {
    and,
    desc,
    eq,
    gte,
    inArray,
    isNull,
    lte,
    or,
    sql,
} from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { FastifyInstance } from "fastify";
import { ok } from "neverthrow";
import z from "zod";

const csvArraySchema = z.preprocess((value) => {
    if (value === undefined) {
        return undefined;
    }

    const values = Array.isArray(value) ? value : [value];

    return values
        .flatMap((entry) => String(entry).split(","))
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0);
}, z.array(z.string()).optional());

const getJobsQuerySchema = z.object({
    query: z.string().trim().min(1).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(25),
    status: z.enum(["open", "closed"]).optional(),
    workArrangementTypes: csvArraySchema,
    employmentKinds: csvArraySchema,
    employmentSchedules: csvArraySchema,
    employmentIr35Statuses: csvArraySchema,
    seniority: csvArraySchema,
    programmingLanguages: csvArraySchema,
    frameworksLibraries: csvArraySchema,
    developerTools: csvArraySchema,
    cloudProviders: csvArraySchema,
    databaseTechnologies: csvArraySchema,
    stackFocuses: csvArraySchema,
    salaryMin: z.coerce.number().int().min(0).optional(),
    salaryMax: z.coerce.number().int().min(0).optional(),
});

export const registerGetJobsEndpoint = (server: FastifyInstance) => {
    server.get(
        "/api/jobs",
        {
            schema: {
                tags: ["Jobs"],
                summary: "Search jobs",
                description:
                    "Returns jobs using hard filters and optional semantic vector search when query is provided.",
                querystring: {
                    type: "object",
                    properties: {
                        query: { type: "string" },
                        page: { type: "number", minimum: 1, default: 1 },
                        pageSize: {
                            type: "number",
                            minimum: 1,
                            maximum: 100,
                            default: 25,
                        },
                        status: { type: "string", enum: ["open", "closed"] },
                        workArrangementTypes: {
                            type: "string",
                            description:
                                "Comma-separated values, e.g. remote,hybrid",
                        },
                        employmentKinds: {
                            type: "string",
                            description:
                                "Comma-separated values, e.g. permanent,contract",
                        },
                        employmentSchedules: {
                            type: "string",
                            description:
                                "Comma-separated values, e.g. full-time,part-time",
                        },
                        employmentIr35Statuses: {
                            type: "string",
                            description:
                                "Comma-separated values, e.g. inside,outside",
                        },
                        seniority: {
                            type: "string",
                            description:
                                "Comma-separated values, e.g. mid,senior",
                        },
                        programmingLanguages: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        frameworksLibraries: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        developerTools: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        cloudProviders: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        databaseTechnologies: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        stackFocuses: {
                            type: "string",
                            description: "Comma-separated canonical values",
                        },
                        salaryMin: { type: "number", minimum: 0 },
                        salaryMax: { type: "number", minimum: 0 },
                    },
                },
                response: {
                    200: {
                        type: "object",
                        properties: {
                            items: {
                                type: "array",
                                items: {
                                    type: "object",
                                    additionalProperties: true,
                                },
                            },
                            page: { type: "number" },
                            pageSize: { type: "number" },
                            total: { type: "number" },
                            appliedQuery: { type: "string" },
                        },
                        required: ["items", "page", "pageSize", "total"],
                    },
                },
            },
        },
        async (request, reply) => {
            const query = getJobsQuerySchema.parse(request.query);
            const result = await searchJobsAsync(query);

            if (result.isErr()) {
                return sendAppErrors(reply, result.error);
            }

            return reply.send(result.value);
        },
    );
};

type GetJobsQuery = z.infer<typeof getJobsQuerySchema>;

const searchJobsAsync = async (
    query: GetJobsQuery,
): Promise<
    AppResult<{
        items: JobSearchResultDto[];
        page: number;
        pageSize: number;
        total: number;
        appliedQuery?: string;
    }>
> => {
    const conditions = [
        isNull(jobsTable.deletedAt),
        ...(query.status ? [eq(jobsTable.status, query.status)] : []),
        ...(query.workArrangementTypes?.length
            ? [inArray(jobsTable.workArrangementType, query.workArrangementTypes)]
            : []),
        ...(query.employmentKinds?.length
            ? [inArray(jobsTable.employmentKind, query.employmentKinds)]
            : []),
        ...(query.employmentSchedules?.length
            ? [
                  inArray(
                      jobsTable.employmentSchedule,
                      query.employmentSchedules,
                  ),
              ]
            : []),
        ...(query.employmentIr35Statuses?.length
            ? [
                  inArray(
                      jobsTable.employmentIr35Status,
                      query.employmentIr35Statuses,
                  ),
              ]
            : []),
        ...(query.seniority?.length
            ? [jsonbContainsAll(jobsTable.seniority, query.seniority)]
            : []),
        ...(query.programmingLanguages?.length
            ? [
                  jsonbContainsAll(
                      jobsTable.programmingLanguages,
                      query.programmingLanguages,
                  ),
              ]
            : []),
        ...(query.frameworksLibraries?.length
            ? [
                  jsonbContainsAll(
                      jobsTable.frameworksLibraries,
                      query.frameworksLibraries,
                  ),
              ]
            : []),
        ...(query.developerTools?.length
            ? [
                  jsonbContainsAll(
                      jobsTable.developerTools,
                      query.developerTools,
                  ),
              ]
            : []),
        ...(query.cloudProviders?.length
            ? [
                  jsonbContainsAll(
                      jobsTable.cloudProviders,
                      query.cloudProviders,
                  ),
              ]
            : []),
        ...(query.databaseTechnologies?.length
            ? [
                  jsonbContainsAll(
                      jobsTable.databaseTechnologies,
                      query.databaseTechnologies,
                  ),
              ]
            : []),
        ...(query.stackFocuses?.length
            ? [inArray(jobsTable.stackFocus, query.stackFocuses)]
            : []),
        ...(query.salaryMin !== undefined
            ? [
                  or(
                      gte(jobsTable.salaryMin, query.salaryMin),
                      gte(jobsTable.salaryMax, query.salaryMin),
                      gte(jobsTable.salaryValue, query.salaryMin),
                  ),
              ]
            : []),
        ...(query.salaryMax !== undefined
            ? [
                  or(
                      lte(jobsTable.salaryMin, query.salaryMax),
                      lte(jobsTable.salaryMax, query.salaryMax),
                      lte(jobsTable.salaryValue, query.salaryMax),
                  ),
              ]
            : []),
    ];

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.pageSize;
    const queryEmbedding = query.query
        ? await embedSearchQueryAsync(query.query)
        : undefined;
    const similarityScore = queryEmbedding
        ? sql<number>`1 - (${jobEmbeddingsTable.embedding} <=> ${toVectorLiteral(
              queryEmbedding,
          )}::vector)`
        : undefined;

    const [rows, countRows] = await Promise.all([
        db
            .select({
                id: jobsTable.id,
                externalId: jobsTable.externalId,
                source: jobsTable.source,
                url: jobsTable.url,
                status: jobsTable.status,
                title: jobsTable.title,
                company: jobsTable.company,
                workArrangementType: jobsTable.workArrangementType,
                workArrangementLocation: jobsTable.workArrangementLocation,
                authorization: jobsTable.authorization,
                employmentKind: jobsTable.employmentKind,
                employmentSchedule: jobsTable.employmentSchedule,
                employmentIr35Status: jobsTable.employmentIr35Status,
                employmentDuration: jobsTable.employmentDuration,
                salaryKind: jobsTable.salaryKind,
                salaryMin: jobsTable.salaryMin,
                salaryMax: jobsTable.salaryMax,
                salaryValue: jobsTable.salaryValue,
                salaryCurrency: jobsTable.salaryCurrency,
                salaryInterval: jobsTable.salaryInterval,
                seniority: jobsTable.seniority,
                postedAt: jobsTable.postedAt,
                programmingLanguages: jobsTable.programmingLanguages,
                frameworksLibraries: jobsTable.frameworksLibraries,
                developerTools: jobsTable.developerTools,
                cloudProviders: jobsTable.cloudProviders,
                databaseTechnologies: jobsTable.databaseTechnologies,
                stackFocus: jobsTable.stackFocus,
                benefits: jobsTable.benefits,
                qualifications: jobsTable.qualifications,
                experience: jobsTable.experience,
                embeddingModel: jobEmbeddingsTable.model,
                ...(similarityScore ? { similarityScore } : {}),
            })
            .from(jobsTable)
            .leftJoin(
                jobEmbeddingsTable,
                and(
                    eq(jobEmbeddingsTable.jobId, jobsTable.id),
                    eq(jobEmbeddingsTable.model, ollamaJobEmbeddingModel),
                ),
            )
            .where(whereClause)
            .orderBy(
                ...(similarityScore
                    ? [desc(similarityScore)]
                    : [desc(jobsTable.postedAt)]),
            )
            .limit(query.pageSize)
            .offset(offset),
        db
            .select({
                count: sql<number>`count(*)::int`,
            })
            .from(jobsTable)
            .where(whereClause),
    ]);

    return ok({
        items: rows.map((row) => ({
            id: row.id,
            externalId: row.externalId,
            source: row.source,
            url: row.url,
            status: row.status,
            title: row.title,
            ...(row.company ? { company: row.company } : {}),
            ...(row.workArrangementType
                ? { workArrangementType: row.workArrangementType }
                : {}),
            ...(row.workArrangementLocation
                ? { workArrangementLocation: row.workArrangementLocation }
                : {}),
            ...(row.authorization ? { authorization: row.authorization } : {}),
            ...(row.employmentKind ? { employmentKind: row.employmentKind } : {}),
            ...(row.employmentSchedule
                ? { employmentSchedule: row.employmentSchedule }
                : {}),
            ...(row.employmentIr35Status
                ? { employmentIr35Status: row.employmentIr35Status }
                : {}),
            ...(row.employmentDuration
                ? { employmentDuration: row.employmentDuration }
                : {}),
            ...(row.salaryKind ? { salaryKind: row.salaryKind } : {}),
            ...(row.salaryMin !== null ? { salaryMin: row.salaryMin } : {}),
            ...(row.salaryMax !== null ? { salaryMax: row.salaryMax } : {}),
            ...(row.salaryValue !== null ? { salaryValue: row.salaryValue } : {}),
            ...(row.salaryCurrency ? { salaryCurrency: row.salaryCurrency } : {}),
            ...(row.salaryInterval ? { salaryInterval: row.salaryInterval } : {}),
            ...(row.seniority ? { seniority: row.seniority } : {}),
            postedAt: row.postedAt.toISOString(),
            programmingLanguages: row.programmingLanguages,
            frameworksLibraries: row.frameworksLibraries,
            developerTools: row.developerTools,
            cloudProviders: row.cloudProviders,
            databaseTechnologies: row.databaseTechnologies,
            ...(row.stackFocus ? { stackFocus: row.stackFocus } : {}),
            benefits: row.benefits,
            ...(row.qualifications ? { qualifications: row.qualifications } : {}),
            ...(row.experience ? { experience: row.experience } : {}),
            ...(row.embeddingModel ? { embeddingModel: row.embeddingModel } : {}),
            ...(row.similarityScore !== undefined
                ? { similarityScore: Number(row.similarityScore) }
                : {}),
        }) satisfies JobSearchResultDto),
        page: query.page,
        pageSize: query.pageSize,
        total: countRows[0]?.count ?? 0,
        ...(query.query ? { appliedQuery: query.query } : {}),
    });
};

const jsonbContainsAll = (
    column: PgColumn,
    values: string[],
) => sql<boolean>`${column} @> ${JSON.stringify(values)}::jsonb`;

const embedSearchQueryAsync = async (query: string): Promise<number[]> => {
    const response = await ollama.embed({
        model: ollamaJobEmbeddingModel,
        input: query,
    });

    return response.embeddings[0] ?? [];
};

const toVectorLiteral = (embedding: number[]): string =>
    `[${embedding.join(",")}]`;

type JobSearchResultDto = {
    id: string;
    externalId: string;
    source: string;
    url: string;
    status: string;
    title: string;
    company?: string;
    workArrangementType?: string;
    workArrangementLocation?: string;
    authorization?: string;
    employmentKind?: string;
    employmentSchedule?: string;
    employmentIr35Status?: string;
    employmentDuration?: string;
    salaryKind?: string;
    salaryMin?: number;
    salaryMax?: number;
    salaryValue?: number;
    salaryCurrency?: string;
    salaryInterval?: string;
    seniority?: string[];
    postedAt: string;
    programmingLanguages: string[];
    frameworksLibraries: string[];
    developerTools: string[];
    cloudProviders: string[];
    databaseTechnologies: string[];
    stackFocus?: string;
    benefits: string[];
    qualifications?: string[];
    experience?: string;
    embeddingModel?: string;
    similarityScore?: number;
};
