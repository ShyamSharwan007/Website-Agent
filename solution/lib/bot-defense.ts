import crypto from "node:crypto";
import { db } from "./db";

// Step 4: layered defences for the browser login and signup forms.
// No single layer stops a determined bot. Together they make abuse slow and
// expensive, while people (and agents with API keys) are unaffected.

// ── Layer 1: requests that don't look like a browser ───────────────────────
// Real browsers always send these headers on a form POST. curl, scripts and
// most HTTP libraries don't. A careful bot can fake them, which is why the
// other layers exist and why step 5 adds cryptographic identity.
const BOT_UA =
  /curl|wget|httpie|python-requests|python-urllib|aiohttp|httpx|go-http-client|okhttp|java\/|node-fetch|undici|axios|postman|insomnia|scrapy|headless|phantomjs|selenium|puppeteer|playwright|bot\b|crawler|spider/i;

export function looksAutomated(req: Request): string | null {
  const h = req.headers;
  const ua = h.get("user-agent") ?? "";
  if (!ua) return "no User-Agent";
  if (BOT_UA.test(ua)) return `automated User-Agent (${ua.slice(0, 40)})`;
  if (!h.get("accept-language")) return "no Accept-Language header";
  // Fetch Metadata: browsers label every request with where it came from.
  const site = h.get("sec-fetch-site");
  if (!site) return "no Sec-Fetch-Site header";
  if (site !== "same-origin") return `cross-site form post (Sec-Fetch-Site: ${site})`;
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return "missing or foreign Origin";
  return null;
}

// ── Layer 2: honeypot + timing token ───────────────────────────────────────
// The honeypot is a hidden field people never see or fill in; simple bots fill
// every field. The timing token is a server-signed timestamp put in the form
// when the page renders: a person needs at least a couple of seconds to type.
export const HONEYPOT_FIELD = "website";
const MIN_FILL_MS = 2_000;
const MAX_AGE_MS = 60 * 60 * 1000;

const secret = () => {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error("SESSION_SECRET is not set. Run ./install.sh");
  return s;
};
const sign = (v: string) => crypto.createHmac("sha256", secret()).update(v).digest("base64url");

export function formToken() {
  const ts = Date.now().toString();
  return `${ts}.${sign(ts)}`;
}

export function checkForm(form: FormData): "ok" | "honeypot" | "bad-token" | "too-fast" {
  if (String(form.get(HONEYPOT_FIELD) ?? "") !== "") return "honeypot";
  const [ts, sig] = String(form.get("ft") ?? "").split(".");
  if (!ts || !sig) return "bad-token";
  const expected = sign(ts);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return "bad-token";
  }
  const age = Date.now() - Number(ts);
  if (age > MAX_AGE_MS) return "bad-token";
  if (age < MIN_FILL_MS) return "too-fast";
  return "ok";
}

// ── Layer 3: rate limit and lockout ────────────────────────────────────────
// Per IP: stops one machine trying many accounts (credential stuffing).
// Per account: stops many machines guessing one password (brute force).
// The lockout is temporary on purpose: a permanent one would let anyone lock
// a victim out of their own account.
const IP_LIMIT = 10; // failed attempts per IP...
const IP_WINDOW = "-1 minutes"; // ...in this window
const ACCOUNT_LIMIT = 5; // failed attempts per account...
const LOCK_MINUTES = 15; // ...locks it for this long

export function clientIp(req: Request) {
  // Only trust X-Forwarded-For when you run behind a proxy you control.
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}

export function checkRateLimit(ip: string, email: string): { ok: true } | { ok: false; retryAfter: number; why: string } {
  const ipFails = db
    .prepare(`SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND success = 0 AND created_at > datetime('now', ?)`)
    .get(ip, IP_WINDOW) as { n: number };
  if (ipFails.n >= IP_LIMIT) return { ok: false, retryAfter: 60, why: "too many failed logins from this IP" };

  // Failures for this account in the lock window, since its last successful login.
  const acct = db
    .prepare(
      `SELECT COUNT(*) AS n, MAX(created_at) AS last FROM login_attempts
       WHERE email = ? AND success = 0
         AND created_at > datetime('now', ?)
         AND created_at > COALESCE((SELECT MAX(created_at) FROM login_attempts WHERE email = ? AND success = 1), '')`,
    )
    .get(email, `-${LOCK_MINUTES} minutes`, email) as { n: number; last: string | null };
  if (acct.n >= ACCOUNT_LIMIT && acct.last) {
    const unlockAt = new Date(acct.last.replace(" ", "T") + "Z").getTime() + LOCK_MINUTES * 60_000;
    return { ok: false, retryAfter: Math.max(1, Math.ceil((unlockAt - Date.now()) / 1000)), why: "account temporarily locked" };
  }
  return { ok: true };
}

export function recordAttempt(ip: string, email: string, success: boolean) {
  db.prepare("INSERT INTO login_attempts (ip, email, success) VALUES (?, ?, ?)").run(ip, email, success ? 1 : 0);
}
