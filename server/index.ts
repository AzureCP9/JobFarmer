import fastify from "fastify";
import { registerApiDocsAsync, registerErrorHandler } from "./common/http";
import { registerJobEndpoints } from "./jobs/endpoints";

const server = fastify({
    logger: true,
    disableRequestLogging: false,
});

const startAsync = async () => {
    registerErrorHandler(server);
    await registerApiDocsAsync(server);
    registerJobEndpoints(server);

    server.get(
        "/ping",
        {
            schema: {
                tags: ["System"],
                summary: "Ping",
                response: {
                    200: {
                        type: "object",
                        properties: {
                            message: { type: "string" },
                        },
                        required: ["message"],
                    },
                },
            },
        },
        async () => {
            return { message: "pong" };
        },
    );

    const port = Number(process.env.PORT ?? "8080");
    const host = process.env.HOST ?? "0.0.0.0";

    try {
        await server.listen({ port, host });

        const localBaseUrl = `http://localhost:${port}`;

        server.log.info(`API: ${localBaseUrl}`);
        server.log.info(`Swagger UI: ${localBaseUrl}/documentation`);
        server.log.info(`Scalar: ${localBaseUrl}/reference`);
    } catch (error) {
        server.log.error(error);
        process.exit(1);
    }
};

void startAsync();
