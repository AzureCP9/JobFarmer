import {
    index,
    integer,
    jsonb,
    pgTable,
    timestamp,
    uniqueIndex,
    varchar,
} from "drizzle-orm/pg-core";
import { dbEntityTimestamps } from "../../../common/persistence/dbEntityTimestamps";
import { DataStandards } from "../../../common/persistence/dataStandards";
import type { LinkedInJob } from "../../linkedin/linkedinJob";

export const jobsTable = pgTable(
    "jobs",
    {
        id: varchar("id", { length: DataStandards.GuidLength }).primaryKey(),
        externalId: varchar("external_id", {
            length: DataStandards.ExternalIdMaxLength,
        }).notNull(),
        source: varchar("source", {
            length: DataStandards.ShortCodeLength,
        }).notNull(),
        url: varchar("url", {
            length: DataStandards.UrlMaxLength,
        }).notNull(),
        status: varchar("status", {
            length: DataStandards.ShortCodeLength,
        }).notNull(),
        title: varchar("title", {
            length: DataStandards.NameMaxLength,
        }).notNull(),
        company: varchar("company", {
            length: DataStandards.NameMaxLength,
        }),
        description: varchar("description", {
            length: DataStandards.LongTextMaxLength,
        }).notNull(),
        workArrangementType: varchar("work_arrangement_type", {
            length: DataStandards.ShortCodeLength,
        }),
        workArrangementLocation: varchar("work_arrangement_location", {
            length: DataStandards.LocationMaxLength,
        }),
        authorization: varchar("authorization", {
            length: DataStandards.AuthorizationMaxLength,
        }),
        employmentKind: varchar("employment_kind", {
            length: DataStandards.ShortCodeLength,
        }),
        employmentSchedule: varchar("employment_schedule", {
            length: DataStandards.ShortCodeLength,
        }),
        employmentIr35Status: varchar("employment_ir35_status", {
            length: DataStandards.ShortCodeLength,
        }),
        employmentDuration: varchar("employment_duration", {
            length: DataStandards.DurationMaxLength,
        }),
        salaryKind: varchar("salary_kind", {
            length: DataStandards.ShortCodeLength,
        }),
        salaryMin: integer("salary_min"),
        salaryMax: integer("salary_max"),
        salaryValue: integer("salary_value"),
        salaryCurrency: varchar("salary_currency", {
            length: DataStandards.CurrencyCodeLength,
        }),
        salaryInterval: varchar("salary_interval", {
            length: DataStandards.ShortCodeLength,
        }),
        seniority: jsonb("seniority").$type<string[]>(),
        submissionDeadline: timestamp("submission_deadline", {
            withTimezone: true,
        }),
        postedAt: timestamp("posted_at", {
            withTimezone: true,
        }).notNull(),
        programmingLanguages: jsonb("programming_languages")
            .$type<string[]>()
            .notNull(),
        frameworksLibraries: jsonb("frameworks_libraries")
            .$type<string[]>()
            .notNull(),
        developerTools: jsonb("developer_tools").$type<string[]>().notNull(),
        cloudProviders: jsonb("cloud_providers").$type<string[]>().notNull(),
        databaseTechnologies: jsonb("database_technologies")
            .$type<string[]>()
            .notNull(),
        hardwareTechnologies: jsonb("hardware_technologies")
            .$type<string[]>()
            .notNull(),
        stackFocus: varchar("stack_focus", {
            length: DataStandards.ShortCodeLength,
        }),
        benefits: jsonb("benefits").$type<string[]>().notNull(),
        qualifications: jsonb("qualifications").$type<string[]>(),
        experience: varchar("experience", {
            length: DataStandards.FreeTextMaxLength,
        }),
        sourceSnapshot: jsonb("source_snapshot").$type<LinkedInJob>().notNull(),
        ...dbEntityTimestamps,
    },
    (table) => [
        uniqueIndex("jobs_source_external_id_idx").on(
            table.source,
            table.externalId,
        ),
        index("jobs_status_idx").on(table.status),
        index("jobs_posted_at_idx").on(table.postedAt),
    ],
);
