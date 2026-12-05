import { NextResponse, type NextRequest } from "next/server";
import { createSession, sessionCookieOptions, SESSION_COOKIE, verifyCredentials } from "@/lib/auth";
import { checkRateLimit, clientIp, recordAttempt } from "@/lib/bot-defense";
import { guardForm } from "@/lib/form-guard";

// The login form posts here as a plain HTML form (works without JavaScript).
export async function POST(req: NextRequest) {
  // Steps 4–5: bot checks, honeypot and timing token (or a verified agent signature).
  const guard = await guardForm(req, "/login");
  if ("refuse" in guard) return guard.refuse;
  const { form, agent } = guard;

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const ip = clientIp(req);

  // Step 4: rate limit per IP and per account, checked before the password.
  const limit = checkRateLimit(ip, email);
  if (!limit.ok) {
    console.log(`[bot] rate limited ${ip} / ${email}: ${limit.why}`);
    const minutes = Math.ceil(limit.retryAfter / 60);
    return new NextResponse(
      `<!doctype html><title>Too many attempts</title><p>Too many login attempts. Try again in ${minutes} minute(s). <a href="/login">Back to log in</a></p>`,
      { status: 429, headers: { "Content-Type": "text/html", "Retry-After": String(limit.retryAfter) } },
    );
  }

  const user = email && password ? await verifyCredentials(email, password) : null;
  recordAttempt(ip, email, Boolean(user));
  if (!user) {
    return NextResponse.redirect(new URL("/login?error=invalid", req.url), 303);
  }

  if (agent) console.log(`[agent] verified agent "${agent}" logged in as ${email}`);
  const { token, expires } = createSession(user.id);
  const res = NextResponse.redirect(new URL("/notes", req.url), 303);
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(expires));
  return res;
}
