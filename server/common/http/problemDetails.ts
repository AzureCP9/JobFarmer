import type { FastifyReply } from "fastify";
import { ZodError } from "zod";
import type { AppError } from "../results";

type ProblemDetails = {
    title: string;
    status: number;
    detail: string;
    type: string;
    errors?: string[];
};

export const sendProblemDetails = (
    reply: FastifyReply,
    problem: ProblemDetails,
) => {
    return reply.status(problem.status).send(problem);
};

export const sendAppErrors = (
    reply: FastifyReply,
    errors: AppError[],
) => {
    if (errors.length === 1) {
        const [error] = errors;

        if (!error) {
            return sendProblemDetails(reply, {
                title: "Bad Request",
                status: 400,
                detail: "The request could not be processed.",
                type: "https://httpstatuses.com/400",
            });
        }

        return sendProblemDetails(reply, {
            title: error.kind,
            status: getStatusCodeForError(error),
            detail: error.message,
            type: `https://httpstatuses.com/${getStatusCodeForError(error)}`,
            errors: [error.message],
        });
    }

    return sendProblemDetails(reply, {
        title: "multiple_errors",
        status: 400,
        detail: "The request could not be processed due to multiple errors.",
        type: "https://httpstatuses.com/400",
        errors: errors.map((error) => error.message),
    });
};

export const sendZodValidationError = (
    reply: FastifyReply,
    error: ZodError,
) => {
    return sendProblemDetails(reply, {
        title: "validation",
        status: 400,
        detail: "The request payload was invalid.",
        type: "https://httpstatuses.com/400",
        errors: error.issues.map((issue) =>
            issue.path.length > 0
                ? `${issue.path.join(".")}: ${issue.message}`
                : issue.message,
        ),
    });
};

const getStatusCodeForError = (error: AppError): number => {
    switch (error.kind) {
        case "not_found":
            return 404;
        case "conflict":
            return 409;
        case "unauthorized":
            return 401;
        case "forbidden":
            return 403;
        case "validation":
        default:
            return 400;
    }
};
