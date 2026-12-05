import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db, type User } from "./db";

export const SESSION_COOKIE = "session";
const SESSION_DAYS = 7;
let dummyHash: string | undefined;

const sha256 = (value: string) => crypto.createHash("sha256").update(value).digest("hex");

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

/** Returns the user if the email/password pair is correct, otherwise null. */
export async function verifyCredentials(email: string, password: string): Promise<User | null> {
  const row = db
    .prepare("SELECT id, email, password_hash FROM users WHERE email = ?")
    .get(email) as (User & { password_hash: string }) | undefined;
  if (!row) {
    // Compare against a dummy hash so a missing user takes as long as a wrong password.
    dummyHash ??= await bcrypt.hash("not-a-real-password", 12);
    await bcrypt.compare(password, dummyHash);
    return null;
  }
  return (await bcrypt.compare(password, row.password_hash)) ? { id: row.id, email: row.email } : null;
}

/** Creates a session row and returns the raw token to put in the cookie. */
export function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").run(
    sha256(token),
    userId,
    expires.toISOString(),
  );
  return { token, expires };
}

export const sessionCookieOptions = (expires: Date) => ({
  httpOnly: true, // not readable from JavaScript
  sameSite: "lax" as const, // not sent on cross-site POSTs (basic CSRF protection)
  secure: process.env.NODE_ENV === "production",
  path: "/",
  expires,
});

/** The logged-in user for the current request, or null. */
export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT users.id, users.email FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .get(sha256(token), new Date().toISOString()) as User | undefined;
  return row ?? null;
}

export async function destroySession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}
