import { err, type Result } from "neverthrow";
import {
    type AppError,
    conflictError,
    forbiddenError,
    notFoundError,
    unauthorizedError,
    validationError,
} from "./errors";

export type AppResult<T> = Result<T, AppError[]>;

export const failure = {
    notFound: <T = never>(message: string, identifier?: unknown): AppResult<T> =>
        err([notFoundError(message, identifier)]),

    conflict: <T = never>(message: string): AppResult<T> =>
        err([conflictError(message)]),

    validation: <T = never>(...messages: string[]): AppResult<T> =>
        err(messages.map((message) => validationError(message))),

    unauthorized: <T = never>(message: string): AppResult<T> =>
        err([unauthorizedError(message)]),

    forbidden: <T = never>(message: string): AppResult<T> =>
        err([forbiddenError(message)]),
};

export const withValidationError = <T>(
    result: AppResult<T>,
    message: string,
    field?: string,
): AppResult<T> => {
    if (result.isOk()) {
        return err([validationError(message, field)]);
    }

    return err([...result.error, validationError(message, field)]);
};

export const asValidationFailure = <T>(result: AppResult<T>): AppResult<T> => {
    if (result.isOk()) {
        return result;
    }

    return err(
        result.error.map((error) =>
            error.kind === "validation"
                ? error
                : validationError(error.message),
        ),
    );
};
