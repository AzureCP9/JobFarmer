export const getRequiredEnv = (...keys: string[]): string => {
    for (const key of keys) {
        const value = process.env[key]?.trim();
        if (value) {
            return value;
        }
    }

    throw new Error(
        `Missing required environment variable. Expected one of: ${keys.join(", ")}`,
    );
};
