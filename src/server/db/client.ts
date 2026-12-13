import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { ENV } from "varlock/env";
import * as schema from "./schema";

export function connectDatabase(connectionString: string) {
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 3_000 });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
}

export type Database = ReturnType<typeof connectDatabase>["db"];
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function usingDatabase<T>(work: (db: Database) => Promise<T>): Promise<T> {
  const connection = connectDatabase(ENV.DATABASE_URL);
  try {
    return await work(connection.db);
  } finally {
    await connection.close();
  }
}
