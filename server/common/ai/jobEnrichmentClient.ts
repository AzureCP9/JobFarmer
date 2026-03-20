import OpenAI from "openai";
import { ollama, ollamaJobIngestModel } from "./ollama";

export type JobEnrichmentMessageRole = "system" | "user" | "assistant";

export type JobEnrichmentMessage = {
    role: JobEnrichmentMessageRole;
    content: string;
};

export type JobEnrichmentAiClient = {
    capabilities: {
        usesStructuredOutputs: boolean;
        includeSchemaInPrompt: boolean;
    };
    runJsonPassAsync(input: {
        messages: JobEnrichmentMessage[];
        temperature: number;
        structuredOutput?: {
            name: string;
            strict: boolean;
            schema: Record<string, unknown>;
        };
        onStreamUpdate?: (content: string) => void;
    }): Promise<string>;
};

export type JobEnrichmentAiConfig =
    | {
          provider: "ollama";
          model: string;
      }
    | {
          provider: "azure-openai";
          apiKey: string;
          baseURL: string;
          deployment: string;
      };

export const describeJobEnrichmentAiConfig = (
    config: JobEnrichmentAiConfig,
): string => {
    switch (config.provider) {
        case "ollama":
            return `provider=ollama model=${config.model}`;
        case "azure-openai":
            return `provider=azure-openai deployment=${config.deployment} baseURL=${config.baseURL}`;
    }
};

export const createJobEnrichmentAiClient = (
    config: JobEnrichmentAiConfig,
): JobEnrichmentAiClient => {
    switch (config.provider) {
        case "ollama":
            return {
                capabilities: {
                    usesStructuredOutputs: false,
                    includeSchemaInPrompt: true,
                },
                runJsonPassAsync: async (input) => {
                    const response = await ollama.chat({
                        model: config.model,
                        format: "json",
                        messages: input.messages,
                        stream: true,
                        think: false,
                        options: {
                            temperature: input.temperature,
                        },
                    });

                    let latestContent = "";

                    for await (const part of response) {
                        latestContent += part.message.content ?? "";
                        input.onStreamUpdate?.(latestContent);
                    }

                    return latestContent;
                },
            };
        case "azure-openai": {
            const client = new OpenAI({
                apiKey: config.apiKey,
                baseURL: config.baseURL,
            });

            return {
                capabilities: {
                    usesStructuredOutputs: true,
                    includeSchemaInPrompt: false,
                },
                runJsonPassAsync: async (input) => {
                    const response = await client.chat.completions.create({
                        model: config.deployment,
                        messages: input.messages,
                        temperature: input.temperature,
                        response_format: input.structuredOutput
                            ? {
                                  type: "json_schema",
                                  json_schema: {
                                      name: input.structuredOutput.name,
                                      strict: input.structuredOutput.strict,
                                      schema: input.structuredOutput.schema,
                                  },
                              }
                            : {
                                  type: "json_object",
                              },
                    });

                    const content = response.choices[0]?.message?.content ?? "";
                    input.onStreamUpdate?.(content);
                    return content;
                },
            };
        }
    }
};
