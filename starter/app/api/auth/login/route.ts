import { NextResponse, type NextRequest } from "next/server";
import { createSession, sessionCookieOptions, SESSION_COOKIE, verifyCredentials } from "@/lib/auth";

// The login form posts here as a plain HTML form (works without JavaScript).
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");

  const user = email && password ? await verifyCredentials(email, password) : null;
  if (!user) {
    return NextResponse.redirect(new URL("/login?error=invalid", req.url), 303);
  }

  const { token, expires } = createSession(user.id);
  const res = NextResponse.redirect(new URL("/notes", req.url), 303);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expires));
  return res;
}
