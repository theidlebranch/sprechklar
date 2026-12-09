import { join } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectDatabase } from "../src/server/db/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Set DATABASE_URL to a PostgreSQL connection URL before running migrations.");
  process.exitCode = 1;
} else {
  const connection = connectDatabase(connectionString);
  try {
    await migrate(connection.db, { migrationsFolder: join(import.meta.dirname, "..", "drizzle") });
    console.log("Database migrations applied.");
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined;
    const code = cause && typeof cause === "object" && "code" in cause ? cause.code : undefined;
    const detail = typeof code === "string" && /^[A-Z0-9]{5}$/.test(code)
      ? ` (PostgreSQL code ${code})`
      : "";
    console.error(`Database migration failed${detail}. Check DATABASE_URL, PostgreSQL connectivity and migration permissions.`);
    process.exitCode = 1;
  } finally {
    await connection.close();
  }
}
