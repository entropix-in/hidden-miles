import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "@/db/schema";

export function loadEnv() {
  try {
    const contents = readFileSync(resolve(process.cwd(), ".env"), "utf8");

    for (const line of contents.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const separator = trimmed.indexOf("=");
      if (separator === -1) continue;

      const key = trimmed.slice(0, separator).trim();
      let value = trimmed.slice(separator + 1).trim();

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  } catch {
    // No .env file: rely on environment variables already being set.
  }
}

/** Loads .env and opens a small pool for CLI scripts. Exits if DB_HOST is missing. */
export function connect() {
  loadEnv();
  if (!process.env.DB_HOST) {
    console.error("DB_HOST is not set. Add your MySQL credentials to .env first.");
    process.exit(1);
  }
  const port = Number(process.env.DB_PORT ?? 3306);
  const database = process.env.DB_NAME ?? "hiddenmiles";
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port,
    database,
    user: process.env.DB_USER ?? "hiddenmiles",
    password: process.env.DB_PASSWORD ?? "",
    waitForConnections: true,
    connectionLimit: 4,
    charset: "utf8mb4",
  });
  return { pool, db: drizzle(pool, { schema, mode: "default" }), label: `${process.env.DB_HOST}:${port} (${database})` };
}
