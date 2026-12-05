import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Notes",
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
      </body>
    </html>
  );
}
