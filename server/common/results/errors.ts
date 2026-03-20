export type ValidationError = {
    kind: "validation";
    message: string;
    field?: string;
};

export type NotFoundError = {
    kind: "not_found";
    message: string;
    identifier?: unknown;
};

export type ConflictError = {
    kind: "conflict";
    message: string;
};

export type UnauthorizedError = {
    kind: "unauthorized";
    message: string;
};

export type ForbiddenError = {
    kind: "forbidden";
    message: string;
};

export type AppError =
    | ValidationError
    | NotFoundError
    | ConflictError
    | UnauthorizedError
    | ForbiddenError;

export const validationError = (
    message: string,
    field?: string,
): ValidationError => ({
    kind: "validation",
    message,
    ...(field ? { field } : {}),
});

export const notFoundError = (
    message: string,
    identifier?: unknown,
): NotFoundError => ({
    kind: "not_found",
    message,
    ...(identifier !== undefined ? { identifier } : {}),
});

export const conflictError = (message: string): ConflictError => ({
    kind: "conflict",
    message,
});

export const unauthorizedError = (message: string): UnauthorizedError => ({
    kind: "unauthorized",
    message,
});

export const forbiddenError = (message: string): ForbiddenError => ({
    kind: "forbidden",
    message,
});
