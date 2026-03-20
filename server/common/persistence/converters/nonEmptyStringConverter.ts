import {
    tryCreateNonEmptyString,
    type NonEmptyString,
} from "@/common/domain/values/primitives";

export const toNonEmptyStringDb = (value: NonEmptyString): string => value;

export const fromNonEmptyStringDb = (value: string): NonEmptyString =>
    tryCreateNonEmptyString(value)._unsafeUnwrap();
