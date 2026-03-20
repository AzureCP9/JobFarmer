import currencyCodes from "currency-codes";
import { err, ok, type Result } from "neverthrow";

export type CurrencyCode = string & {
    readonly __brand: "CurrencyCode";
};

export const tryCreateCurrencyCode = (
    value: string,
): Result<CurrencyCode, string> => {
    const normalized = value.trim().toUpperCase();

    if (!currencyCodes.code(normalized)) {
        return err("must be a valid ISO 4217 code");
    }

    return ok(normalized as CurrencyCode);
};
