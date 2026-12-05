import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";

// Step 1: a clear title and description on every page helps agents (and search engines).
export const metadata: Metadata = {
  title: { default: "Notes: a private notepad with an agent API", template: "%s · Notes" },
  description: "Keep a private list of text notes. AI agents can manage them through a JSON API with a scoped API key.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  return (
    <html lang="en">
      <body>
        <header className="nav">
          <Link href="/" className="brand">Notes</Link>
          <nav>
            {user ? (
              <>
                <Link href="/notes">My notes</Link>
                <Link href="/settings/keys">API keys</Link>
                <span className="muted">{user.email}</span>
                <form method="post" action="/api/auth/logout">
                  <button type="submit" className="link">Log out</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/signup" className="button small">Sign up</Link>
              </>
            )}
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site muted">
          Building an AI agent? Start with <a href="/agents">Getting started for agents</a> or{" "}
          <a href="/llms.txt">llms.txt</a>.
        </footer>
      </body>
    </html>
  );
}
