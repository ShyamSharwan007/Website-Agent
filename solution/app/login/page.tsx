import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import BotFields from "../bot-fields";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your Notes account. Agents: use an API key instead, see /agents.",
};

const ERRORS: Record<string, string> = {
  retry: "Please try again.",
  invalid: "Wrong email or password.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/notes");
  const { error } = await searchParams;

  return (
    <section className="auth card stack">
      <h1>Log in</h1>
      {error && <p className="error">{ERRORS[error] ?? "Something went wrong."}</p>}
      <form method="post" action="/api/auth/login" className="stack">
        <BotFields />
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button type="submit">Log in</button>
      </form>
      <p className="muted">
        No account? <Link href="/signup">Sign up</Link>
      </p>
    </section>
  );
}
