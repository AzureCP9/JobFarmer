import type { FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { sendProblemDetails, sendZodValidationError } from "./problemDetails";

export const registerErrorHandler = (server: FastifyInstance) => {
    server.setErrorHandler((error, request, reply) => {
        request.log.error(error);

        if (error instanceof ZodError) {
            return sendZodValidationError(reply, error);
        }

        return sendProblemDetails(reply, {
            title: "internal_server_error",
            status: 500,
            detail: "An unexpected error occurred.",
            type: "https://httpstatuses.com/500",
        });
    });
};
