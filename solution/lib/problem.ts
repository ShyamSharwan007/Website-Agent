// Errors written for agents: RFC 9457 "problem details" JSON with a link to the docs.
// A clear error tells an agent what went wrong *and what to do next*.

export function problem(
  status: number,
  title: string,
  detail: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return new Response(JSON.stringify({ type: "about:blank", title, status, detail, docs: "/agents.md", ...extra }), {
    status,
    headers: { "Content-Type": "application/problem+json", ...headers },
  });
}
