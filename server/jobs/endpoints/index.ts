import type { FastifyInstance } from "fastify";
import { registerGetJobsEndpoint } from "./getJobs";

export const registerJobEndpoints = (server: FastifyInstance) => {
    registerGetJobsEndpoint(server);
};
