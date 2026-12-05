import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import KeysClient from "./keys-client";

export const metadata: Metadata = {
  title: "API keys",
  description: "Create and revoke API keys that let AI agents use your notes.",
};

export default async function KeysPage() {
  if (!(await getCurrentUser())) redirect("/login");
  return (
    <section className="stack">
      <h1>API keys</h1>
      <p className="muted">
        Give an AI agent its own key instead of your password. You choose what it can do, and you can revoke it at any
        time. Agents should read <a href="/agents">Getting started for agents</a>.
      </p>
      <KeysClient />
    </section>
  );
}
