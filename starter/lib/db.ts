import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

// One SQLite connection per server process. In dev, Next.js reloads modules
// on every change, so we keep the connection on globalThis to avoid leaks.
const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "app.db");

const globalForDb = globalThis as unknown as { db?: Database.Database };

function open(): Database.Database {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  // Create tables if they don't exist yet (install.sh also does this).
  db.exec(fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8"));
  return db;
}

export const db = globalForDb.db ?? (globalForDb.db = open());

export type User = { id: number; email: string };
export type Note = {
  id: number;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
};
