import "dotenv/config";
import { spawn } from "node:child_process";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import {
    chromium,
    type Browser,
    type BrowserContext,
    type Page,
} from "playwright";

const CHROME_DEBUG_URL = "http://127.0.0.1:9222";
const CHROME_CDP_VERSION_URL = `${CHROME_DEBUG_URL}/json/version`;

export const connectOrLaunchChrome = async (): Promise<Browser> => {
    const existingBrowser = await tryConnectToChrome();

    if (existingBrowser) {
        return existingBrowser;
    }

    launchChromeWithDebugging();
    await waitForChromeDebugEndpoint();

    return chromium.connectOverCDP(CHROME_DEBUG_URL);
};

export const getOrCreateContext = (browser: Browser): BrowserContext => {
    const existingContext = browser.contexts()[0];

    if (existingContext) {
        return existingContext;
    }

    throw new Error("Chrome is connected but no browser context is available.");
};

export const getOrCreatePage = async (
    context: BrowserContext,
): Promise<Page> => {
    const existingPage = context.pages()[0];

    if (existingPage) {
        return existingPage;
    }

    return context.newPage();
};

const tryConnectToChrome = async (): Promise<Browser | null> => {
    try {
        return await chromium.connectOverCDP(CHROME_DEBUG_URL);
    } catch {
        return null;
    }
};

const launchChromeWithDebugging = (): void => {
    const chromeDebugProfileDir = path.resolve(
        process.cwd(),
        ".playwright",
        "chrome-cdp-profile",
    );
    const chromeCommand = resolveChromeCommand();

    spawn(
        chromeCommand,
        [
            `--remote-debugging-port=9222`,
            `--user-data-dir=${chromeDebugProfileDir}`,
            `--disable-extensions`,
            `--disable-component-extensions-with-background-pages`,
            `--new-window`,
            "https://www.linkedin.com/jobs/",
        ],
        {
            detached: true,
            stdio: "ignore",
        },
    );
};

const resolveChromeCommand = (): string => {
    const configuredChromePath = process.env.CHROME_PATH;

    if (configuredChromePath) {
        return configuredChromePath;
    }

    throw new Error(
        [
            "CHROME_PATH is not set.",
            "Set CHROME_PATH in your .env file to the browser executable you want to use",
            "or start Chrome with remote debugging enabled before running this command.",
        ].join(" "),
    );
};

const waitForChromeDebugEndpoint = async (): Promise<void> => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
            const response = await fetch(CHROME_CDP_VERSION_URL);

            if (response.ok) {
                return;
            }
        } catch {
            // Ignore connection errors until Chrome is ready.
        }

        await delay(500);
    }

    throw new Error(
        "Chrome remote debugging endpoint did not become available.",
    );
};
