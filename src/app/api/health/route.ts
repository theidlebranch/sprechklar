import * as Sentry from "@sentry/nextjs";
import { sql } from "drizzle-orm";
import { ENV } from "varlock/env";
import { connectDatabase } from "../../../server/db/client";
import { reportDatabaseHealthFailure } from "../../../server/monitoring";

export async function GET() {
  const connectionString = ENV.DATABASE_URL;
  if (!connectionString) {
    return Response.json({ status: "unavailable", code: "DATABASE_URL_REQUIRED" }, { status: 503 });
  }

  const connection = connectDatabase(connectionString);
  try {
    await connection.db.execute(sql`select 1 from sessions limit 1`);
    return Response.json({ status: "ok", database: "ready" });
  } catch (error) {
    Sentry.logger.error("Database health check failed");
    reportDatabaseHealthFailure(error);
    return Response.json(
      {
        status: "unavailable",
        code: "DATABASE_NOT_READY",
        message: "Check that PostgreSQL is running and run pnpm run db:migrate.",
      },
      { status: 503 },
    );
  } finally {
    await connection.close();
  }
}
