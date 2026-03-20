import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const connectionString = process.env.DB_CONNECTION_STRING;

if (!connectionString)
    throw new Error("DB_CONNECTION_STRING was not configured");

const postgresPool = new Pool({
    connectionString,
});

export const db = drizzle({
    client: postgresPool,
});
