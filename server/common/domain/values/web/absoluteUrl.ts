import { err, ok, type Result } from "neverthrow";

export type AbsoluteUrl = string & {
    readonly __brand: "AbsoluteUrl";
};

export const tryCreateAbsoluteUrl = (
    value: string,
): Result<AbsoluteUrl, string> => {
    try {
        const url = new URL(value);
        return ok(url.toString() as AbsoluteUrl);
    } catch {
        return err("must be a valid absolute URL");
    }
};
