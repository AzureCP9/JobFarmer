import {
    tryCreateAbsoluteUrl,
    type AbsoluteUrl,
} from "@/common/domain/values/web";

export const toAbsoluteUrlDb = (value: AbsoluteUrl): string => value;

export const fromAbsoluteUrlDb = (value: string): AbsoluteUrl =>
    tryCreateAbsoluteUrl(value)._unsafeUnwrap();
