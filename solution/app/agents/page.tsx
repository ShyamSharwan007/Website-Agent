import type { Metadata } from "next";
import { headers } from "next/headers";
import { agentGuide } from "@/lib/agent-docs";

export const metadata: Metadata = {
  title: "Getting started for agents",
  description: "How an AI agent gets an API key and manages a user's notes through the Notes API.",
  alternates: { types: { "text/markdown": "/agents.md" } },
};

export default async function AgentsPage() {
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  return (
    <section className="stack">
      <p className="muted">
        Also available as plain markdown at <a href="/agents.md">/agents.md</a> and as an{" "}
        <a href="/openapi.json">OpenAPI description</a>.
      </p>
      <pre className="doc">{agentGuide(origin)}</pre>
    </section>
  );
}
