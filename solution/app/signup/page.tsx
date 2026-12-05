import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import BotFields from "../bot-fields";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create a free Notes account.",
};

const ERRORS: Record<string, string> = {
  retry: "Please try again.",
  email: "Please enter a valid email.",
  password: "Password must be at least 8 characters.",
  taken: "An account with that email already exists.",
};

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getCurrentUser()) redirect("/notes");
  const { error } = await searchParams;

  return (
    <section className="auth card stack">
      <h1>Sign up</h1>
      {error && <p className="error">{ERRORS[error] ?? "Something went wrong."}</p>}
      <form method="post" action="/api/auth/signup" className="stack">
        <BotFields />
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="new-password" minLength={8} required />
        </label>
        <button type="submit">Create account</button>
      </form>
      <p className="muted">
        Have an account? <Link href="/login">Log in</Link>
      </p>
    </section>
  );
}
