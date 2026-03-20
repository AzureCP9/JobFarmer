import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import scalarApiReference from "@scalar/fastify-api-reference";
import type { FastifyInstance } from "fastify";

export const registerApiDocsAsync = async (server: FastifyInstance) => {
    await server.register(swagger, {
        openapi: {
            info: {
                title: "Job Farmer API",
                description:
                    "API for querying ingested jobs with hard filters and semantic search.",
                version: "1.0.0",
            },
            servers: [
                {
                    url: "http://localhost:8080",
                    description: "Local development",
                },
            ],
            tags: [
                {
                    name: "System",
                    description: "Health and system endpoints",
                },
                {
                    name: "Jobs",
                    description: "Job search and retrieval endpoints",
                },
            ],
        },
    });

    await server.register(swaggerUi, {
        routePrefix: "/documentation",
    });

    await server.register(scalarApiReference, {
        routePrefix: "/reference",
        configuration: {
            title: "Job Farmer API",
            theme: "default",
        },
    });
};
