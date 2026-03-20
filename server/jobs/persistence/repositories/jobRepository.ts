import { db } from "@/common/persistence/db";
import { and, eq, isNull } from "drizzle-orm";
import type { JobEmbedding } from "../../embedding";
import type { LinkedInJob } from "../../linkedin/linkedinJob";
import { mapJobEmbeddingToJobEmbeddingDbInsert } from "../mappers/jobEmbeddingMapper";
import { mapJobToJobDbInsert } from "../mappers/jobMapper";
import { jobEmbeddingsTable } from "../schemas/jobEmbeddings";
import { jobsTable } from "../schemas/jobs";

export const getLinkedInJobSourceSnapshotByExternalIdAsync = async (
    externalId: LinkedInJob["id"],
): Promise<LinkedInJob | undefined> => {
    const [jobDb] = await db
        .select({
            sourceSnapshot: jobsTable.sourceSnapshot,
        })
        .from(jobsTable)
        .where(
            and(
                eq(jobsTable.source, "linkedin"),
                eq(jobsTable.externalId, externalId),
                isNull(jobsTable.deletedAt),
            ),
        )
        .limit(1);

    if (!jobDb) {
        return undefined;
    }

    return jobDb.sourceSnapshot;
};

export const saveEmbeddedJobAsync = async (
    jobEmbedding: JobEmbedding,
    sourceSnapshot: LinkedInJob,
): Promise<void> => {
    await db.transaction(async (tx) => {
        const { id, createdAt, deletedAt, ...jobUpsertSet } =
            mapJobToJobDbInsert(jobEmbedding.job);

        const [persistedJob] = await tx
            .insert(jobsTable)
            .values({
                id,
                ...jobUpsertSet,
                sourceSnapshot,
            })
            .onConflictDoUpdate({
                target: [jobsTable.source, jobsTable.externalId],
                set: {
                    ...jobUpsertSet,
                    sourceSnapshot,
                    updatedAt: new Date(),
                },
            })
            .returning({
                id: jobsTable.id,
            });

        if (!persistedJob) {
            throw new Error(
                `Failed to persist job ${jobEmbedding.job.externalId}`,
            );
        }

        await tx
            .delete(jobEmbeddingsTable)
            .where(
                and(
                    eq(jobEmbeddingsTable.jobId, persistedJob.id),
                    eq(
                        jobEmbeddingsTable.model,
                        mapJobEmbeddingToJobEmbeddingDbInsert(
                            jobEmbedding,
                            persistedJob.id,
                        ).model,
                    ),
                ),
            );

        const jobEmbeddingDbInsert = mapJobEmbeddingToJobEmbeddingDbInsert(
            jobEmbedding,
            persistedJob.id,
        );

        await tx.insert(jobEmbeddingsTable).values(jobEmbeddingDbInsert);
    });
};

export const saveEmbeddedJobsAsync = async (
    jobEmbeddings: JobEmbedding[],
    sourceSnapshots: LinkedInJob[],
): Promise<void> => {
    for (const [index, jobEmbedding] of jobEmbeddings.entries()) {
        const sourceSnapshot = sourceSnapshots[index];

        if (!sourceSnapshot) {
            throw new Error("Missing source snapshot for embedded job");
        }

        await saveEmbeddedJobAsync(jobEmbedding, sourceSnapshot);
    }
};
