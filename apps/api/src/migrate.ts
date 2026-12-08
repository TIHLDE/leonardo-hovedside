import { env } from "@leonardo/core/env";
import { DISABLED_TIMEOUTS, createDb } from "@leonardo/db";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const MIGRATIONS_FOLDER = "./drizzle";

console.log(`Applying database migrations from ${MIGRATIONS_FOLDER}`);

try {
    const db = createDb({
        connectionString: env.DATABASE_URL,
        timeouts: DISABLED_TIMEOUTS,
    });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log("Database migrations applied");
    process.exit(0);
} catch (error) {
    console.error("Database migration failed — aborting startup", error);
    process.exit(1);
}
