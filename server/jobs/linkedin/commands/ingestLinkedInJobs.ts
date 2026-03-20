import { confirm, input, number } from "@inquirer/prompts";
import {
    connectOrLaunchChrome,
    getOrCreateContext,
    getOrCreatePage,
} from "@/common/browser";
import {
    createJobEnrichmentAiClient,
    describeJobEnrichmentAiConfig,
} from "@/common/ai/jobEnrichmentClient";
import chalk from "chalk";
import ora from "ora";
import type { Frame, Page } from "playwright";
import {
    LINKEDIN_EMPLOYMENT_TYPES,
    LINKEDIN_LOCATION_TYPES,
    type LinkedInJob,
} from "../linkedinJob";
import { sleep } from "@/common/async";
import { ensureTextContent } from "@/common/playwright";
import {
    enrichLinkedInJobsAsync,
    type LinkedInJobEnrichmentStreamUpdate,
} from "../enrichment";
import { mapNormalizedLinkedInJobsToJobs } from "../mapping";
import { normalizeEnrichedLinkedInJobs } from "../normalization";
import { embedJobAsync } from "@/jobs/embedding";
import {
    getLinkedInJobSourceSnapshotByExternalIdAsync,
    saveEmbeddedJobAsync,
} from "@/jobs/persistence/repositories/jobRepository";
import { areLinkedInJobsEquivalent } from "../linkedinJob";
import { linkedInIngestionConfig } from "../linkedinIngestionConfig";

export const ingestLinkedInJobsAsync = async (): Promise<void> => {
    const runStartedAt = Date.now();
    printIngestBanner();
    printIngestConfig(linkedInIngestionConfig);

    const scrapedJobs = await scrapeLinkedJobsAsync();
    const compareStartedAt = Date.now();
    const compareSpinner = ora(
        "[linkedin-ingest:diff] Checking source snapshots...",
    ).start();
    const changedScrapedJobs: LinkedInJob[] = [];
    let skippedCount = 0;

    for (const scrapedJob of scrapedJobs) {
        const existingSourceSnapshot =
            await getLinkedInJobSourceSnapshotByExternalIdAsync(scrapedJob.id);

        if (
            existingSourceSnapshot &&
            areLinkedInJobsEquivalent(existingSourceSnapshot, scrapedJob)
        ) {
            skippedCount += 1;
            continue;
        }

        changedScrapedJobs.push(scrapedJob);
    }

    compareSpinner.succeed(
        `[linkedin-ingest:diff] new=${changedScrapedJobs.length} skipped=${skippedCount} in ${formatDuration(Date.now() - compareStartedAt)}`,
    );

    const enrichStartedAt = Date.now();
    const enrichSpinner = ora(
        "[linkedin-ingest:enrich] Enriching job with AI...",
    ).start();
    const jobEnrichmentClient = createJobEnrichmentAiClient(
        linkedInIngestionConfig.ai,
    );
    const enrichedJobs = await enrichLinkedInJobsAsync(
        changedScrapedJobs,
        jobEnrichmentClient,
        {
            enableReview: linkedInIngestionConfig.enableReview,
        },
        (update) => {
            enrichSpinner.text = formatEnrichSpinnerText(update);
        },
    );
    enrichSpinner.succeed(
        `[linkedin-ingest:enrich] enriched=${enrichedJobs.length} in ${formatDuration(Date.now() - enrichStartedAt)}`,
    );

    const normalizeStartedAt = Date.now();
    const normalizeSpinner = ora(
        "[linkedin-ingest:normalize] Canonicalizing enrichment...",
    ).start();
    const normalizedJobs = normalizeEnrichedLinkedInJobs(enrichedJobs);
    normalizeSpinner.succeed(
        `[linkedin-ingest:normalize] normalized=${normalizedJobs.length} in ${formatDuration(Date.now() - normalizeStartedAt)}`,
    );

    const mapStartedAt = Date.now();
    const mapSpinner = ora(
        "[linkedin-ingest:map] Validating domain jobs...",
    ).start();
    const jobs = mapNormalizedLinkedInJobsToJobs(normalizedJobs);
    mapSpinner.succeed(
        `[linkedin-ingest:map] mapped=${jobs.length} in ${formatDuration(Date.now() - mapStartedAt)}`,
    );

    let embeddedCount = 0;
    let storedCount = 0;
    const storeStartedAt = Date.now();
    const storeSpinner = ora(
        `[linkedin-ingest:store] ${formatProgress(0, jobs.length)} Preparing...`,
    ).start();

    for (const [index, job] of jobs.entries()) {
        const sourceSnapshot = changedScrapedJobs[index];

        if (!sourceSnapshot) {
            throw new Error("Missing LinkedIn source snapshot for mapped job");
        }

        const processedCount = storedCount;
        storeSpinner.text = formatStoreSpinnerText(
            processedCount,
            jobs.length,
            "Embed",
            job.title,
        );
        const embeddedJob = await embedJobAsync(job);
        embeddedCount += 1;
        storeSpinner.text = formatStoreSpinnerText(
            processedCount,
            jobs.length,
            "Store",
            job.title,
        );
        await saveEmbeddedJobAsync(embeddedJob, sourceSnapshot);
        storedCount += 1;
    }

    storeSpinner.succeed(
        `[linkedin-ingest:store] stored=${storedCount} embedded=${embeddedCount} in ${formatDuration(Date.now() - storeStartedAt)}`,
    );

    printRunSummary({
        scraped: scrapedJobs.length,
        enriched: enrichedJobs.length,
        mapped: jobs.length,
        stored: storedCount,
        skipped: skippedCount,
        embedded: embeddedCount,
        totalDurationMs: Date.now() - runStartedAt,
    });
};

const scrapeLinkedJobsAsync = async (): Promise<LinkedInJob[]> => {
    const linkedInJobsSearchUrl = "https://www.linkedin.com/jobs/search";
    const browser = await connectOrLaunchChrome();
    const context = getOrCreateContext(browser);
    const page = await getOrCreatePage(context);

    console.log(chalk.cyan("[linkedin-ingest] LinkedIn ingestion ready."));
    console.log(
        chalk.dim(
            "[linkedin-ingest] Use the opened browser to log in and navigate to the LinkedIn search page you want.",
        ),
    );

    const jobCount = await number({
        message:
            "[linkedin-ingest] What is the maximum number of jobs you want to process?",
        default: 10,
        min: 1,
    });

    const maxJobs = jobCount ?? 10;

    while (true) {
        await input({
            message:
                "[linkedin-ingest] When the LinkedIn results page is ready, press Enter to continue.",
        });

        const currentUrl = page.url();
        if (currentUrl.startsWith(linkedInJobsSearchUrl)) {
            break;
        }

        console.log(
            chalk.yellow(
                "[linkedin-ingest] You are not on the LinkedIn jobs search page yet. Navigate to:",
            ),
        );
        console.log(chalk.cyan(linkedInJobsSearchUrl));
        console.log(chalk.dim(`[linkedin-ingest] Current URL: ${currentUrl}`));
    }

    const spinner = ora(
        "[linkedin-ingest:scrape] Scraping LinkedIn jobs...",
    ).start();
    const jobs: LinkedInJob[] = [];
    try {
        await page.waitForLoadState("domcontentloaded");

        const jobsIframe = await page
            .locator('iframe[data-testid="interop-iframe"]')
            .elementHandle();

        const jobsFrame = await jobsIframe?.contentFrame();

        if (!jobsFrame) {
            throw new Error("Could not resolve LinkedIn jobs iframe.");
        }

        const nextPageLocator = jobsFrame.locator(
            "button[aria-label='View next page']",
        );

        const jobListItemsLocator = jobsFrame.locator(
            "main#main li.scaffold-layout__list-item[data-occludable-job-id]",
        );

        while (jobs.length < maxJobs) {
            await jobListItemsLocator.first().waitFor({ state: "visible" });

            const jobListItems = await jobListItemsLocator.all();

            for (const jobListItem of jobListItems) {
                await jobListItem.click();
                const job = await scrapeLinkedInJobAsync(page, jobsFrame);

                if (!job) {
                    continue;
                }

                jobs.push(job);
                spinner.text = formatScrapeSpinnerText(
                    jobs.length,
                    maxJobs,
                    job.title,
                );
                if (jobs.length >= maxJobs) break;
                await sleep(1500);
            }

            if (jobs.length >= maxJobs) break;

            const nextPageExists = await nextPageLocator.isVisible();
            if (!nextPageExists) break;

            await nextPageLocator.click();
        }

        const previewJobs = jobs.slice(0, 5);
        console.log(
            chalk.dim("[linkedin-ingest:scrape] Previewing scraped jobs:"),
        );
        console.table(
            previewJobs.map(({ id, title }) => ({
                id,
                title,
            })),
        );

        if (jobs.length > previewJobs.length) {
            console.log(
                chalk.dim(
                    `[linkedin-ingest:scrape] ...and ${jobs.length - previewJobs.length} more`,
                ),
            );
        }

        spinner.succeed(
            `[linkedin-ingest:scrape] Scraped '${jobs.length}' jobs!`,
        );
        return jobs;
    } catch (error) {
        spinner.fail(
            "[linkedin-ingest:scrape] Failed to prepare LinkedIn ingestion.",
        );
        throw error;
    } finally {
        await browser.close();
    }
};

const scrapeLinkedInJobAsync = async (
    page: Page,
    frame: Frame,
): Promise<LinkedInJob | undefined> => {
    const url = page.url();
    const title = await ensureTextContent(
        frame.locator("div.job-view-layout.jobs-details h1"),
    );

    const noLongerAcceptingApplications = await frame
        .locator("span")
        .filter({ hasText: "No longer accepting applications" })
        .first()
        .isVisible()
        .catch(() => false);

    if (noLongerAcceptingApplications) {
        console.log(
            chalk.dim(
                `[linkedin-ingest:scrape] Skipping closed job: ${title} (${url})`,
            ),
        );
        return undefined;
    }

    const subtitleContainer = frame.locator(
        "div.job-details-jobs-unified-top-card__tertiary-description-container",
    );
    const subtitleText = await ensureTextContent(subtitleContainer);
    const subtitleTexts = subtitleText
        .split("·")
        .flatMap((text) => text.split(/\r?\n+/))
        .map((text) => text.trim())
        .filter((text) => text.length > 0);

    const postedAgoMatch =
        /\b\d+\s+(minute|hour|day|week|month|year)s?\s+ago(?=[A-Z]|\b|$)/i.exec(
            subtitleText,
        );
    const postedAgo = postedAgoMatch?.[0];
    const location = postedAgoMatch
        ? extractLinkedInLocation(subtitleText, postedAgoMatch.index)
        : subtitleTexts[0];

    if (!location) {
        throw new Error(`LinkedIn job location was missing for URL: ${url}`);
    }

    if (!postedAgo) {
        throw new Error(
            `LinkedIn postedAgo text was missing for URL: ${url}. Subtitle text: ${subtitleText}. Parsed subtitle texts: ${subtitleTexts.join(" | ")}`,
        );
    }

    const badgesTexts = (
        await frame
            .locator(".job-details-fit-level-preferences button")
            .allTextContents()
    )
        .map((text) => text.trim())
        .filter(Boolean);

    const employmentType = LINKEDIN_EMPLOYMENT_TYPES.find((type) =>
        badgesTexts.some((text) => text.includes(type)),
    );

    const employmentLocationType = LINKEDIN_LOCATION_TYPES.find((type) =>
        badgesTexts.some((text) => text.includes(type)),
    );

    const salary = badgesTexts.find((text) => /\d/.test(text));
    const description = await ensureTextContent(
        frame.locator("article.jobs-description__container"),
    );
    const id = /(?<=currentJobId=)\d*(?=&)/.exec(url)?.[0];

    if (!id) throw new Error("Job Id was missing from url");

    const job: LinkedInJob = {
        id,
        url,
        title,
        postedAgo,
        description,
        location,
        ...(employmentType ? { employmentType } : {}),
        ...(employmentLocationType ? { employmentLocationType } : {}),
        ...(salary ? { salary } : {}),
    };

    return job;
};

function extractLinkedInLocation(
    subtitleText: string,
    postedAgoIndex: number,
): string | undefined {
    const leadingText = subtitleText.slice(0, postedAgoIndex);

    const location = leadingText
        .split(/[·|\r\n]+/)
        .map((text) => text.trim())
        .filter((text) => text.length > 0)
        .at(-1);

    return location;
}

void ingestLinkedInJobsAsync().catch((error) => {
    console.error(error);
    process.exit(1);
});

function printIngestBanner(): void {
    const title = " LinkedIn Ingest ";
    const width = 54;
    const top = chalk.cyan("┌" + "─".repeat(width) + "┐");
    const middle =
        chalk.cyan("│") +
        chalk.bold.cyan(
            title.padStart((width + title.length) / 2).padEnd(width),
        ) +
        chalk.cyan("│");
    const bottom = chalk.cyan("└" + "─".repeat(width) + "┘");

    console.log(top);
    console.log(middle);
    console.log(bottom);
    console.log(
        chalk.dim(
            "[linkedin-ingest] Scrape, enrich with AI, embed semantics, and persist jobs.",
        ),
    );
}

function printRunSummary(summary: {
    scraped: number;
    enriched: number;
    mapped: number;
    stored: number;
    skipped: number;
    embedded: number;
    totalDurationMs: number;
}): void {
    console.log(chalk.green("[linkedin-ingest:summary] Run complete."));
    console.log(
        chalk.dim(
            `[linkedin-ingest:summary] scraped=${summary.scraped} enriched=${summary.enriched} mapped=${summary.mapped} embedded=${summary.embedded} stored=${summary.stored} skipped=${summary.skipped} total=${formatDuration(summary.totalDurationMs)}`,
        ),
    );
}

function printIngestConfig(config: typeof linkedInIngestionConfig): void {
    console.log(
        chalk.dim(
            `[linkedin-ingest:config] enrichAi=${describeJobEnrichmentAiConfig(config.ai)} review=${config.enableReview ? "enabled" : "disabled"}`,
        ),
    );
}

function formatProgress(current: number, total: number): string {
    const safeTotal = Math.max(total, 1);
    const clampedCurrent = Math.min(Math.max(current, 0), safeTotal);
    const width = 12;
    const filledWidth = Math.round((clampedCurrent / safeTotal) * width);
    const emptyWidth = width - filledWidth;
    const bar = `${"=".repeat(filledWidth)}${"·".repeat(emptyWidth)}`;

    return `[${bar}] ${clampedCurrent}/${safeTotal}`;
}

function formatDuration(durationMs: number): string {
    if (durationMs < 1000) {
        return `${durationMs}ms`;
    }

    return `${(durationMs / 1000).toFixed(1)}s`;
}

function truncate(value: string, maxLength: number): string {
    return value.length <= maxLength
        ? value
        : `${value.slice(0, maxLength - 3)}...`;
}

function formatStoreSpinnerText(
    current: number,
    total: number,
    stage: "Check" | "Skip" | "Embed" | "Store",
    jobTitle: string,
): string {
    return `[linkedin-ingest:store] ${formatProgress(current, total)} ${stage} ${truncate(jobTitle, 28)}`;
}

function formatScrapeSpinnerText(
    current: number,
    total: number,
    jobTitle: string,
): string {
    return `[linkedin-ingest:scrape] ${formatProgress(current, total)} Scraped ${truncate(jobTitle, 28)}`;
}

function formatEnrichSpinnerText(
    update: LinkedInJobEnrichmentStreamUpdate,
): string {
    const header = `[linkedin-ingest:enrich] ${formatProgress(update.index, update.total)} AI ${truncate(update.job.title, 24)}`;
    const tailLines = getTailLines(update.content, 5, 72);

    return tailLines.length === 0
        ? header
        : `${header}\n${tailLines.map((line) => chalk.dim(line)).join("\n")}`;
}

function getTailLines(
    content: string,
    maxLines: number,
    wrapAt: number,
): string[] {
    const normalized = content.replace(/\r/g, "");
    const rawLines = normalized
        .split("\n")
        .flatMap((line) => wrapLine(line, wrapAt))
        .map((line) => line.trimEnd())
        .filter((line) => line.length > 0);

    return rawLines.slice(-maxLines);
}

function wrapLine(value: string, width: number): string[] {
    if (value.length <= width) {
        return [value];
    }

    const lines: string[] = [];

    for (let index = 0; index < value.length; index += width) {
        lines.push(value.slice(index, index + width));
    }

    return lines;
}
