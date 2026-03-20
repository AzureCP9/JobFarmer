import {
    tryCreateCurrencyCode,
    type CurrencyCode,
} from "@/common/domain/values/finance";

export const toCurrencyCodeDb = (value: CurrencyCode): string => value;

export const fromCurrencyCodeDb = (value: string): CurrencyCode =>
    tryCreateCurrencyCode(value)._unsafeUnwrap();
