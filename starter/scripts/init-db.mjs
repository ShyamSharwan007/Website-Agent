// Creates the SQLite database (data/app.db) and seeds a demo user with a few notes.
// Safe to run more than once.
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "app.db");
const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "demo1234";

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8"));

const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(DEMO_EMAIL);
if (existing) {
  console.log(`Database ready at ${DB_PATH} (demo user already exists).`);
} else {
  const { lastInsertRowid: userId } = db
    .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
    .run(DEMO_EMAIL, bcrypt.hashSync(DEMO_PASSWORD, 12));
  const addNote = db.prepare("INSERT INTO notes (user_id, title, body) VALUES (?, ?, ?)");
  addNote.run(userId, "Welcome to Notes", "This is a seeded note. Edit or delete it.");
  addNote.run(userId, "Workshop goal", "Make this site understandable and usable by AI agents.");
  addNote.run(userId, "Groceries", "Milk\nEggs\nCoffee");
  console.log(`Database created at ${DB_PATH} with demo user ${DEMO_EMAIL}.`);
}
db.close();
