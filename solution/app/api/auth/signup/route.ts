import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { createSession, hashPassword, sessionCookieOptions, SESSION_COOKIE } from "@/lib/auth";
import { guardForm } from "@/lib/form-guard";

export async function POST(req: NextRequest) {
  // Steps 4–5: the same bot checks as login, so bots can't mass-create accounts.
  const guard = await guardForm(req, "/signup");
  if ("refuse" in guard) return guard.refuse;
  const { form } = guard;

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");

  const back = (error: string) => NextResponse.redirect(new URL(`/signup?error=${error}`, req.url), 303);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return back("email");
  if (password.length < 8) return back("password");
  if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return back("taken");

  const { lastInsertRowid } = db
    .prepare("INSERT INTO users (email, password_hash) VALUES (?, ?)")
    .run(email, await hashPassword(password));

  const { token, expires } = createSession(Number(lastInsertRowid));
  const res = NextResponse.redirect(new URL("/notes", req.url), 303);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expires));
  return res;
}
