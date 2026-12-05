// Step 1: /llms.txt — a short markdown summary of the site for LLMs and agents.
// Format: https://llmstxt.org  (H1 name, blockquote summary, then sections of links)
// We build it in a route (instead of public/llms.txt) so the links are absolute.

export function GET(req: Request) {
  const origin = new URL(req.url).origin;
  const body = `# Notes

> Notes is a small web app where people keep a private list of text notes.
> Each note has a title and a body. Agents can read and manage a user's notes
> through a JSON API, using an API key the user creates for them.

Agents should use the API, not the browser login form. Automated logins to /login are blocked.

## Docs for agents

- [Getting started for agents](${origin}/agents.md): how to get an API key and make your first call
- [OpenAPI description](${origin}/openapi.json): every API endpoint, its inputs and outputs

## Pages for people

- [Home](${origin}/): what the app is
- [Sign up](${origin}/signup): create an account (people only)
- [API keys](${origin}/settings/keys): where a user creates a key for an agent

## Optional

- [robots.txt](${origin}/robots.txt): which paths automated clients may visit
`;
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8" } });
}
