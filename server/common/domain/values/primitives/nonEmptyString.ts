import { err, ok, type Result } from "neverthrow";

export type NonEmptyString = string & {
    readonly __brand: "NonEmptyString";
};

export const tryCreateNonEmptyString = (
    value: string,
): Result<NonEmptyString, string> => {
    const normalized = value.trim();

    if (normalized.length === 0) {
        return err("must not be empty");
    }

    return ok(normalized as NonEmptyString);
};
