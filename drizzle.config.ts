import "dotenv/config";
import { defineConfig } from "drizzle-kit";

const connectionString = process.env.DB_CONNECTION_STRING;

if (!connectionString) {
    throw new Error("DB_CONNECTION_STRING was not configured");
}

export default defineConfig({
    out: "./server/common/persistence/migrations",
    schema: "./server/**/persistence/schemas/**/*.ts",
    dialect: "postgresql",
    dbCredentials: {
        url: connectionString,
    },
});
