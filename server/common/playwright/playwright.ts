import type { Locator } from "playwright";

export const ensureTextContent = async (locator: Locator): Promise<string> => {
    const text = await locator.textContent();
    if (!text) throw new Error("Expected locator to have text content");
    return text.trim();
};
