# Make a website agent-ready: workshop handout

You'll take a small notes app and make it ready for AI agents, step by step:

1. **Understandable:** an agent can learn what the site is from `llms.txt`.
2. **Usable:** an agent can find a getting-started guide and an OpenAPI description, and use the API.
3. **Safely accessible:** an agent gets its own scoped API key, never the user's password.
4. **Protected:** unknown bots can't hammer or script the human login form.
5. **Verifiable (extra):** trusted agents prove who they are with a cryptographic signature.

| Step | Topic | Time |
|---|---|---|
| 0 | Set up and tour the starter | 15 min |
| 1 | Make the site understandable (`llms.txt`, `robots.txt`, metadata) | 25 min |
| 2 | Agent onboarding (`/agents`, OpenAPI) | 35 min |
| 3 | Scoped API keys for agents | 35 min |
| 4 | Stop unwanted bots | 40 min |
| 5 | Signed agent identity (extra) | 20 min |
| — | Wrap-up | 10 min |

Every step has: **Why**, **Your task**, **Done when** (a check you can run), the **Solution** with an explanation, and **Learn more** links. Try the task before reading the solution.

---

## Step 0: Set up and tour the starter (15 min)

### Set up

You need Node.js 20.9 or newer.

```bash
cd starter
./install.sh
npm run dev
```

`install.sh` checks your Node version, installs packages, writes `.env.local` with a random `SESSION_SECRET`, and creates `data/app.db` with a demo user. Open http://localhost:3000 and log in as **demo@example.com / demo1234**. Add a note.

### Tour

| Path | What it does |
|---|---|
| `db/schema.sql` | Tables `users`, `sessions`, `notes` |
| `lib/db.ts` | Opens SQLite (`better-sqlite3`) once per server process |
| `lib/auth.ts` | bcrypt password hashes, session tokens, `getCurrentUser()` |
| `app/api/auth/login/route.ts` | The login form posts here (a plain HTML form, no JavaScript needed) |
| `app/api/notes/...` | The JSON notes API. The notes page uses it. **Cookie only.** |

Three details worth noticing:

- **Sessions:** the cookie holds a random token, and the database stores only its SHA-256 hash. Someone who steals the database can't log in as your users.
- **Cookie flags:** `httpOnly` (JavaScript can't read it) and `sameSite: "lax"` (not sent on cross-site POSTs, which blocks basic CSRF).
- **Same timing for every login failure:** when the email doesn't exist we still run bcrypt against a dummy hash, so "no such user" and "wrong password" take the same time. Attackers can't use the timing to find out which emails have accounts.

### The "before" test

Point an agent (Claude Code, Cursor, ChatGPT with browsing, etc.) at the site and ask:

> Visit http://localhost:3000. What does this site do? How would you add a note for me programmatically?

Save the answer. At this point the site has no machine-readable description, no docs, and no way for an agent to authenticate except asking for your password. You'll ask the same question at the end.

### Learn more
- [Next.js: Authentication guide](https://nextjs.org/docs/app/guides/authentication)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)

---

## Step 1: Make the site understandable to agents (25 min)

### Why
An agent landing on your site sees HTML made for people: menus, styling, JavaScript. It has to guess what matters. `llms.txt` is a proposed convention: a short markdown file at `/llms.txt` that says what the site is and links to the pages an LLM should read. Separately, `robots.txt` says which paths automated clients are welcome on, and clear page titles and descriptions help every machine reader.

### Your task
1. Serve `/llms.txt`: an H1 with the site name, a one-paragraph `>` summary, then `##` sections with links (docs for agents, pages for people). Use absolute URLs.
2. Add `robots.txt` that allows the public and agent pages and disallows `/login`, `/signup`, `/notes`, `/settings`, `/api/auth/`.
3. Give every page a real title and meta description, using a title template in the root layout.
4. Add a footer link "Building an AI agent? Start here" so the agent docs can be found from any page.

> **Hint:** put the file in `public/llms.txt` for the quick version. A route handler at `app/llms.txt/route.ts` lets you build absolute links from the request's origin. For robots, Next.js has a metadata file `app/robots.ts`.

### Done when

```bash
curl -i http://localhost:3000/llms.txt      # 200, text/markdown
curl http://localhost:3000/robots.txt
curl -s http://localhost:3000/login | grep -o '<title>[^<]*'   # "Log in · Notes"
```

Then give an agent **only** the llms.txt URL and ask what the site does. It should describe the site correctly.

### Solution

**`app/llms.txt/route.ts`**

```ts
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
```

The format, from llmstxt.org: an H1 (required), a blockquote summary, optional free text, then H2 sections of `[name](url): description` links. An `## Optional` section marks links an agent can skip when it's short on context. We serve it as `text/markdown` because that's what it is, and because it's the cheapest format for an LLM to read.

**`app/robots.ts`**

```ts
import type { MetadataRoute } from "next";

// Step 1: robots.txt says which paths automated clients are welcome on.
// It is a polite request, not a security control: step 4 enforces the rules.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/llms.txt", "/agents", "/agents.md", "/openapi.json"],
        disallow: ["/login", "/signup", "/notes", "/settings", "/api/auth/"],
      },
    ],
  };
}
```

Next.js turns this into `/robots.txt`. Remember: **robots.txt is a request, not a lock.** Polite crawlers follow it, attackers ignore it. It tells good bots where *not* to go (the login form), and step 4 enforces it for the ones that don't listen.

**Metadata in `app/layout.tsx`** (and a `metadata` export on each page):

```tsx
// Step 1: a clear title and description on every page helps agents (and search engines).
export const metadata: Metadata = {
  title: { default: "Notes: a private notepad with an agent API", template: "%s · Notes" },
  description: "Keep a private list of text notes. AI agents can manage them through a JSON API with a scoped API key.",
};
```

```tsx
// app/login/page.tsx
export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to your Notes account. Agents: use an API key instead, see /agents.",
};
```

Note the login description speaks to agents directly. Agents that do land on the login page are told where to go instead.

**Footer link in the layout:**

```tsx
<footer className="site muted">
  Building an AI agent? Start with <a href="/agents">Getting started for agents</a> or{" "}
  <a href="/llms.txt">llms.txt</a>.
</footer>
```

### Discuss
- `llms.txt` is a community proposal, not a standard. It's cheap to add, though, and some agent tools already look for it.
- Good HTML (real `<label>`s, `<button>`s, headings) is also agent-readiness: browser-driving agents read the accessibility tree, just like screen readers.

### Learn more
- [llmstxt.org: the /llms.txt proposal and format](https://llmstxt.org/)
- [Answer.AI: why /llms.txt was proposed](https://www.answer.ai/posts/2024-09-03-llmstxt.html)
- [Google: Introduction to robots.txt](https://developers.google.com/search/docs/crawling-indexing/robots/intro)
- [RFC 9309: Robots Exclusion Protocol](https://www.rfc-editor.org/rfc/rfc9309)
- [Next.js: robots.txt metadata file](https://nextjs.org/docs/app/api-reference/file-conventions/metadata/robots)
- [Next.js: metadata and generateMetadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
- [MDN: HTML, a good basis for accessibility](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Accessibility/HTML)

---

## Step 2: Help agents get started (35 min)

### Why
Knowing *what* a site does isn't enough; an agent needs to know *how* to use it. People get onboarding screens. Agents need a getting-started page in plain markdown, and a machine-readable API description (OpenAPI) they can call from without guessing.

### Your task
1. Write a getting-started guide for agents that covers how to get a key (the next step builds this), how to send it, example `curl` calls, and what each error means.
2. Serve it twice: as raw markdown at `/agents.md` (for agents) and as a page at `/agents` (for people), from **one** source.
3. Describe the notes API in OpenAPI 3.1 at `/openapi.json`: the endpoints, request bodies, responses, the security scheme and the error format.
4. Link both from `llms.txt`.

> **Hint:** a folder named `app/agents.md/` with a `route.ts` inside serves the URL `/agents.md`.

### Done when

```bash
curl http://localhost:3000/agents.md
curl -s http://localhost:3000/openapi.json | head -c 300
```

Give an agent only `http://localhost:3000` and ask: "How would you create a note on this site through its API?" It should find llms.txt, then `/agents.md`, and describe the key and the POST call.

### Solution

**`lib/agent-docs.ts`:** one markdown source.

````ts
// Step 2: one markdown source for the agent guide, served as /agents (HTML)
// and /agents.md (raw markdown, easiest for an agent to read).

export function agentGuide(origin: string) {
  return `# Getting started for agents

Notes stores private text notes for people. As an agent, you can list, create,
update and delete a user's notes through the JSON API at \`${origin}/api\`.

## 1. Get an API key from the user

You cannot sign up or log in through the browser form; automated logins are blocked.
Ask the user to:

1. Log in at ${origin}/login
2. Open ${origin}/settings/keys
3. Create a key for you, choosing the access you need:
   - \`notes:read\`: list notes
   - \`notes:write\`: create, update and delete notes
4. Give you the key. It starts with \`nk_\` and is shown only once.

## 2. Send the key with every request

\`\`\`
Authorization: Bearer nk_...
\`\`\`

## 3. Make calls

List notes:

\`\`\`bash
curl ${origin}/api/notes -H "Authorization: Bearer $NOTES_KEY"
\`\`\`

Create a note:

\`\`\`bash
curl -X POST ${origin}/api/notes \\
  -H "Authorization: Bearer $NOTES_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"title": "Call the dentist", "body": "Tuesday before noon"}'
\`\`\`

Update a note: \`PATCH /api/notes/{id}\` with \`{"title"?, "body"?}\`.
Delete a note: \`DELETE /api/notes/{id}\`.

The full description is in ${origin}/openapi.json.

## Errors

Errors are JSON (\`application/problem+json\`) with \`title\`, \`detail\` and a \`docs\` link:

| Status | Meaning | What to do |
|---|---|---|
| 401 | Missing, wrong or revoked key | Ask the user for a new key |
| 403 | The key lacks a scope | Ask the user for a key with that scope |
| 404 | The note doesn't exist or isn't this user's | Re-list notes |
| 429 | Too many requests | Wait for \`Retry-After\` seconds |

## Verified agents (optional)

If you operate a well-known agent, you can sign your requests with HTTP Message
Signatures (Web Bot Auth). Signed requests from agents we trust are labelled as
verified. Ask the site owner to add your public key.
`;
}
````

**`app/agents.md/route.ts`**

```ts
import { agentGuide } from "@/lib/agent-docs";

export function GET(req: Request) {
  return new Response(agentGuide(new URL(req.url).origin), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
```

**`app/agents/page.tsx`:** the same text for people, plus a `<link rel="alternate" type="text/markdown">` pointing to the markdown version.

```tsx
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
```

**`lib/openapi.ts`** and **`app/openapi.json/route.ts`**

```ts
// Step 2: OpenAPI 3.1 description of the notes API.
// Agents (and tools like Swagger UI or MCP generators) read this to learn the API.

const problem = { $ref: "#/components/responses/Problem" };

export function openApiSpec(origin: string) {
  return {
    openapi: "3.1.0",
    info: {
      title: "Notes API",
      version: "1.0.0",
      description:
        "Read and manage a user's private notes. Authenticate with an API key the user creates at /settings/keys. Getting started: /agents.md",
    },
    servers: [{ url: origin }],
    security: [{ apiKey: [] }],
    paths: {
      "/api/notes": {
        get: {
          operationId: "listNotes",
          summary: "List the user's notes, newest first",
          description: "Needs the notes:read scope.",
          responses: {
            "200": {
              description: "The notes",
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: { notes: { type: "array", items: { $ref: "#/components/schemas/Note" } } },
                  },
                },
              },
            },
            "401": problem,
            "403": problem,
            "429": problem,
          },
        },
        post: {
          operationId: "createNote",
          summary: "Create a note",
          description: "Needs the notes:write scope.",
          requestBody: {
            required: true,
            content: { "application/json": { schema: { $ref: "#/components/schemas/NoteInput" } } },
          },
          responses: {
            "201": {
              description: "The new note",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { note: { $ref: "#/components/schemas/Note" } } },
                },
              },
            },
            "400": problem,
            "401": problem,
            "403": problem,
            "429": problem,
          },
        },
      },
      "/api/notes/{id}": {
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        patch: {
          operationId: "updateNote",
          summary: "Change a note's title and/or body",
          description: "Needs the notes:write scope. Fields you leave out are unchanged.",
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: { title: { type: "string", minLength: 1 }, body: { type: "string" } },
                },
              },
            },
          },
          responses: {
            "200": {
              description: "The updated note",
              content: {
                "application/json": {
                  schema: { type: "object", properties: { note: { $ref: "#/components/schemas/Note" } } },
                },
              },
            },
            "400": problem,
            "401": problem,
            "403": problem,
            "404": problem,
          },
        },
        delete: {
          operationId: "deleteNote",
          summary: "Delete a note",
          description: "Needs the notes:write scope.",
          responses: { "204": { description: "Deleted" }, "401": problem, "403": problem, "404": problem },
        },
      },
    },
    components: {
      securitySchemes: {
        apiKey: {
          type: "http",
          scheme: "bearer",
          description: "An API key starting with nk_, created by the user at /settings/keys.",
        },
      },
      schemas: {
        Note: {
          type: "object",
          required: ["id", "title", "body", "created_at", "updated_at"],
          properties: {
            id: { type: "integer" },
            title: { type: "string" },
            body: { type: "string" },
            created_at: { type: "string", description: "UTC, YYYY-MM-DD HH:MM:SS" },
            updated_at: { type: "string", description: "UTC, YYYY-MM-DD HH:MM:SS" },
          },
        },
        NoteInput: {
          type: "object",
          required: ["title"],
          properties: { title: { type: "string", minLength: 1 }, body: { type: "string", default: "" } },
        },
        Problem: {
          type: "object",
          description: "RFC 9457 problem details",
          properties: {
            type: { type: "string" },
            title: { type: "string" },
            status: { type: "integer" },
            detail: { type: "string" },
            docs: { type: "string", description: "Where to read how to fix this" },
          },
        },
      },
      responses: {
        Problem: {
          description: "An error, explained",
          content: { "application/problem+json": { schema: { $ref: "#/components/schemas/Problem" } } },
        },
      },
    },
  };
}
```

```ts
import { openApiSpec } from "@/lib/openapi";

export function GET(req: Request) {
  return Response.json(openApiSpec(new URL(req.url).origin));
}
```

What makes this guide good for agents:
- **It says what not to do** ("you cannot log in through the browser form"), so the agent doesn't waste steps.
- **It puts the human in the loop for access:** the agent asks the user for a key; it never asks for a password.
- **It gives copy-paste examples.** LLMs follow examples better than prose.
- **It includes an error table with *what to do next*.** That's how an agent recovers on its own.
- **The OpenAPI has `operationId`s and summaries.** Tools that turn OpenAPI into agent tools (including MCP generators) use these as tool names and descriptions.

### Discuss
- The same OpenAPI file can generate an MCP server, SDKs, and Swagger UI docs. Writing it once pays off several times.

### Learn more
- [OpenAPI Initiative: Learn OpenAPI](https://learn.openapis.org/)
- [OpenAPI 3.1.0 specification](https://spec.openapis.org/oas/v3.1.0.html)
- [Swagger: Bearer authentication in OpenAPI](https://swagger.io/docs/specification/v3_0/authentication/bearer-authentication/)
- [Next.js: route handlers (route.ts)](https://nextjs.org/docs/app/api-reference/file-conventions/route)
- [Model Context Protocol](https://modelcontextprotocol.io/): the next step after OpenAPI, giving agents tools directly

---

## Step 3: Give agents their own key (35 min)

### Why
If an agent uses your password, it can do *everything* you can: change your email, delete your account. You can't tell its actions from yours, and you can't cut it off without changing your password. A scoped API key fixes all three problems: limited power, its own identity, and revocable in one click.

### Your task
1. Add an `api_keys` table: `name`, a short `prefix` (shown in the UI), `key_hash`, `scopes`, `last_used_at`, `revoked_at`. **Never store the key itself.**
2. Add `/settings/keys`, where a logged-in user creates a key (choosing read-only or read-write), sees it **once**, sees their keys and revokes one.
3. Make the notes API accept `Authorization: Bearer nk_...` as well as the session cookie, and enforce scopes: `notes:read` for GET, `notes:write` for POST, PATCH and DELETE.
4. Make errors useful to agents: JSON problem details with `title`, `detail`, and a `docs` link.
5. Managing keys must need the browser session. A key must not be able to create more keys.

### Done when

```bash
KEY_RO=nk_...   # a read-only key from /settings/keys
KEY_RW=nk_...   # a read-write key

curl -i http://localhost:3000/api/notes -H "Authorization: Bearer $KEY_RO"            # 200
curl -i -X POST http://localhost:3000/api/notes -H "Authorization: Bearer $KEY_RO" \
  -H "Content-Type: application/json" -d '{"title":"x"}'                               # 403, "Missing scope"
curl -i -X POST http://localhost:3000/api/notes -H "Authorization: Bearer $KEY_RW" \
  -H "Content-Type: application/json" -d '{"title":"From an agent"}'                   # 201
# revoke a key in the UI, then use it again                                            # 401
```

Then give an agent a read-write key and the site URL, and ask it to add a note. Check the note appears in the UI.

### Solution

**Schema (`db/schema.sql`):**

```sql
-- ── Step 3: API keys for agents ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS api_keys (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  prefix       TEXT NOT NULL,
  key_hash     TEXT NOT NULL UNIQUE,
  scopes       TEXT NOT NULL,            -- space-separated, e.g. "notes:read notes:write"
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT,
  revoked_at   TEXT
);
```

**`lib/api-keys.ts`**

```ts
import crypto from "node:crypto";
import { db } from "./db";

// Step 3: API keys for agents.
// - The key is random and shown to the user once. We store only its SHA-256 hash,
//   so a database leak doesn't leak usable keys. (A fast hash is fine here because
//   the key is long and random, unlike a password.)
// - The "nk_" prefix makes keys easy to recognise, and to catch with secret scanners.

export const SCOPES = ["notes:read", "notes:write"] as const;
export type Scope = (typeof SCOPES)[number];

export type ApiKeyRow = {
  id: number;
  name: string;
  prefix: string;
  scopes: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("hex");

export function createApiKey(userId: number, name: string, scopes: Scope[]) {
  const key = `nk_${crypto.randomBytes(24).toString("base64url")}`;
  const prefix = key.slice(0, 10);
  const row = db
    .prepare(
      `INSERT INTO api_keys (user_id, name, prefix, key_hash, scopes) VALUES (?, ?, ?, ?, ?)
       RETURNING id, name, prefix, scopes, created_at, last_used_at, revoked_at`,
    )
    .get(userId, name, prefix, sha256(key), scopes.join(" ")) as ApiKeyRow;
  return { key, row };
}

export function listApiKeys(userId: number) {
  return db
    .prepare(
      `SELECT id, name, prefix, scopes, created_at, last_used_at, revoked_at
       FROM api_keys WHERE user_id = ? ORDER BY id DESC`,
    )
    .all(userId) as ApiKeyRow[];
}

export function revokeApiKey(userId: number, id: number) {
  return db
    .prepare("UPDATE api_keys SET revoked_at = datetime('now') WHERE id = ? AND user_id = ? AND revoked_at IS NULL")
    .run(id, userId).changes > 0;
}

/** Looks up a key. Returns its owner and scopes, or null if unknown or revoked. */
export function findApiKey(key: string) {
  const row = db
    .prepare("SELECT id, user_id, scopes FROM api_keys WHERE key_hash = ? AND revoked_at IS NULL")
    .get(sha256(key)) as { id: number; user_id: number; scopes: string } | undefined;
  if (!row) return null;
  db.prepare("UPDATE api_keys SET last_used_at = datetime('now') WHERE id = ?").run(row.id);
  return { keyId: row.id, userId: row.user_id, scopes: row.scopes.split(" ") as Scope[] };
}
```

**`lib/problem.ts`:** errors written for agents.

```ts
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
```

**`lib/request-auth.ts`:** one function decides who is calling. (The `verifyAgentSignature` line belongs to step 5. Leave it out until then.)

```ts
import { getCurrentUser } from "./auth";
import { findApiKey, SCOPES, type Scope } from "./api-keys";
import { problem } from "./problem";
import { verifyAgentSignature } from "./web-bot-auth";

// Step 3: one place that decides who is calling the API.
// - "Authorization: Bearer nk_..." → an agent using an API key (scopes from the key)
// - session cookie                 → the person in the browser (all scopes)

export type Caller = {
  userId: number;
  via: "api-key" | "session";
  scopes: Scope[];
  agent: string | null; // Step 5: name of a verified (signed) agent, if any
};

type AuthResult = { caller: Caller; error?: never } | { caller?: never; error: Response };

export async function authenticate(req: Request, needed: Scope): Promise<AuthResult> {
  const agent = (await verifyAgentSignature(req))?.name ?? null;
  const header = req.headers.get("authorization");

  if (header) {
    const match = header.match(/^Bearer\s+(nk_[A-Za-z0-9_-]+)$/);
    const found = match ? findApiKey(match[1]) : null;
    if (!found) {
      return {
        error: problem(401, "Invalid API key", "The API key is missing, malformed or revoked. Ask the user to create a new one at /settings/keys.", {}, { "WWW-Authenticate": 'Bearer realm="notes"' }),
      };
    }
    if (!found.scopes.includes(needed)) {
      return {
        error: problem(403, "Missing scope", `This key does not have the "${needed}" scope. Ask the user for a key that includes it.`, { required_scope: needed, key_scopes: found.scopes }),
      };
    }
    return { caller: { userId: found.userId, via: "api-key", scopes: found.scopes, agent } };
  }

  const user = await getCurrentUser();
  if (user) return { caller: { userId: user.id, via: "session", scopes: [...SCOPES], agent } };

  return {
    error: problem(401, "Authentication required", "Send an API key as 'Authorization: Bearer nk_...'. See the docs link for how to get one.", {}, { "WWW-Authenticate": 'Bearer realm="notes"' }),
  };
}
```

**`app/api/notes/route.ts`:** each handler now starts with `authenticate(req, scope)`.

```ts
import { NextResponse } from "next/server";
import { db, type Note } from "@/lib/db";
import { authenticate } from "@/lib/request-auth";
import { problem } from "@/lib/problem";

// JSON notes API. Accepts the browser session cookie (the UI) or an API key (agents).

export async function GET(req: Request) {
  const { caller, error } = await authenticate(req, "notes:read");
  if (error) return error;

  const notes = db
    .prepare("SELECT id, title, body, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY id DESC")
    .all(caller.userId) as Note[];
  return NextResponse.json({ notes });
}

export async function POST(req: Request) {
  const { caller, error } = await authenticate(req, "notes:write");
  if (error) return error;

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body : "";
  if (!title) return problem(400, "Invalid note", "Send JSON like {\"title\": \"...\", \"body\": \"...\"}. title is required.");

  const note = db
    .prepare(
      "INSERT INTO notes (user_id, title, body) VALUES (?, ?, ?) RETURNING id, title, body, created_at, updated_at",
    )
    .get(caller.userId, title, body) as Note;
  if (caller.agent) console.log(`[agent] ${caller.agent} created note ${note.id}`);
  return NextResponse.json({ note }, { status: 201 });
}
```

`app/api/notes/[id]/route.ts` changes the same way: `authenticate(req, "notes:write")` at the top of PATCH and DELETE, and `problem(404, ...)` for a missing note.

**Key management (session only): `app/api/keys/route.ts`**

```ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createApiKey, listApiKeys, SCOPES, type Scope } from "@/lib/api-keys";

// Step 3: managing keys needs the browser session. An API key can never create
// more keys, so a leaked key can't be used to keep access after it's revoked.

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  return NextResponse.json({ keys: listApiKeys(user.id) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const input = await req.json().catch(() => null);
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 60) : "";
  const scopes: Scope[] = Array.isArray(input?.scopes)
    ? SCOPES.filter((s) => input.scopes.includes(s))
    : [];
  if (!name) return NextResponse.json({ error: "Give the key a name" }, { status: 400 });
  if (!scopes.length) return NextResponse.json({ error: "Choose at least one scope" }, { status: 400 });

  const { key, row } = createApiKey(user.id, name, scopes);
  // The only time the full key is ever returned.
  return NextResponse.json({ key, apiKey: row }, { status: 201 });
}
```

**`app/api/keys/[id]/route.ts`**

```ts
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { revokeApiKey } from "@/lib/api-keys";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const { id } = await params;
  if (!revokeApiKey(user.id, Number(id))) return NextResponse.json({ error: "Key not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
```

**The page: `app/settings/keys/page.tsx` and `keys-client.tsx`**

```tsx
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
```

```tsx
"use client";

import { useEffect, useState } from "react";

type ApiKey = {
  id: number;
  name: string;
  prefix: string;
  scopes: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

export default function KeysClient() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [write, setWrite] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/keys");
    if (res.ok) setKeys((await res.json()).keys);
  }
  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const scopes = write ? ["notes:read", "notes:write"] : ["notes:read"];
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, scopes }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Could not create the key.");
    setNewKey(data.key);
    setName("");
    load();
  }

  async function revoke(id: number) {
    await fetch(`/api/keys/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="stack">
      <form onSubmit={create} className="card stack">
        <label>
          Key name (which agent is it for?)
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="My assistant" required />
        </label>
        <label className="row" style={{ flexDirection: "row" }}>
          <input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} />
          Allow changes (notes:write). Without this the key can only read.
        </label>
        {error && <p className="error">{error}</p>}
        <div>
          <button type="submit">Create key</button>
        </div>
      </form>

      {newKey && (
        <div className="card stack">
          <strong>Copy this key now. It won&apos;t be shown again.</strong>
          <code className="key">{newKey}</code>
        </div>
      )}

      <table>
        <thead>
          <tr><th>Name</th><th>Key</th><th>Scopes</th><th>Last used</th><th></th></tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k.id} className={k.revoked_at ? "muted" : ""}>
              <td>{k.name}</td>
              <td><code>{k.prefix}…</code></td>
              <td>{k.scopes}</td>
              <td>{k.last_used_at ?? "never"}</td>
              <td>
                {k.revoked_at ? "revoked" : <button className="danger" onClick={() => revoke(k.id)}>Revoke</button>}
              </td>
            </tr>
          ))}
          {!keys.length && (
            <tr><td colSpan={5} className="muted">No keys yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
```

Why it's built this way:
- **Only the hash is stored.** A database leak doesn't hand out working keys. Plain SHA-256 is fine for keys (unlike passwords) because a 24-byte random key can't be guessed by brute force; bcrypt would only slow down every API call.
- **A recognisable prefix (`nk_`).** People can tell keys apart, and secret scanners (GitHub's, for example) can spot leaked keys in code. GitHub's `ghp_` tokens work the same way.
- **Least privilege.** A read-only key can't delete anything, even if the agent is tricked by a prompt injection.
- **`last_used_at`.** Users can see which keys are active and revoke stale ones.
- **Keys can't mint keys.** A leaked key dies when it's revoked.
- **401 vs 403.** 401 means "who are you?" (bad or missing key). 403 means "I know you, but you can't do that" (missing scope). An agent handles each differently.

### Discuss
- Next step up from keys: the **OAuth 2.0 device flow** (RFC 8628). The agent shows a code, the user approves it in the browser, and the agent gets a token without copy-pasting a key.
- Rate-limit API keys too, per key.

### Learn more
- [OWASP API Security Top 10 (2023)](https://owasp.org/API-Security/editions/2023/en/0x11-t10/): see API1 (object-level authorization) and API2 (broken authentication)
- [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html)
- [GitHub: behind the new token formats (prefixes, checksums)](https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/)
- [GitHub: about secret scanning](https://docs.github.com/en/code-security/secret-scanning/introduction/about-secret-scanning)
- [RFC 6750: Bearer token usage](https://www.rfc-editor.org/rfc/rfc6750)
- [RFC 9457: Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457)
- [RFC 8628: OAuth 2.0 Device Authorization Grant](https://www.rfc-editor.org/rfc/rfc8628)

---

## Step 4: Stop unwanted bots (40 min)

### Why
Now that agents have a proper way in (the API with a key), the human login form should be for humans only. Bots hitting it are trying to guess passwords (brute force), test leaked passwords from other sites (credential stuffing), or mass-create accounts. No single trick stops them, so we stack three layers:

| Layer | Stops | Fooled by |
|---|---|---|
| 1. Browser checks (User-Agent, Fetch Metadata, Origin) | curl, scripts, most HTTP libraries | a bot that fakes the headers |
| 2. Honeypot + timing token | form-filling bots, instant submissions | a bot that loads the page and waits |
| 3. Rate limit + lockout | password guessing at scale | (slows everyone; it's the backstop) |

### Your task
1. **Layer 1:** on POST to login and signup, refuse requests with no or automated User-Agent, no `Accept-Language`, no `Sec-Fetch-Site` (or a cross-site one), or a missing or foreign `Origin`. Reply **403** with JSON pointing agents to `/agents.md`.
2. **Layer 2:** add a hidden honeypot field and a server-signed timestamp (HMAC with `SESSION_SECRET`) to both forms. Reject a filled honeypot (silently, like a wrong password), a missing or forged token, or a submission in under 2 seconds.
3. **Layer 3:** record every login attempt in SQLite. More than 10 failures per IP per minute, or 5 failures for one account within 15 minutes, returns **429** with `Retry-After`.
4. Real browser logins must still work.

### Done when

```bash
# Layer 1: a script is turned away with a pointer to the docs
curl -i -X POST http://localhost:3000/api/auth/login -d "email=demo@example.com&password=demo1234"   # 403

# Layer 3: a bot that fakes browser headers and waits out the timer still gets rate limited
node scripts/attack-login.mjs http://localhost:3000 demo@example.com 12
# attempts 1–5: 303 ...error=invalid    attempts 6+: 429 rate limited, Retry-After 900s
```

…and logging in through the browser still works. (After testing, clear the lockout with `node -e 'new (require("better-sqlite3"))("data/app.db").exec("DELETE FROM login_attempts")'`.)

### Solution

**Schema:**

```sql
-- ── Step 4: login attempts, for rate limiting and lockout ───────────────
CREATE TABLE IF NOT EXISTS login_attempts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ip         TEXT NOT NULL,
  email      TEXT NOT NULL COLLATE NOCASE,
  success    INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_attempts_ip ON login_attempts(ip, created_at);
CREATE INDEX IF NOT EXISTS idx_attempts_email ON login_attempts(email, created_at);
```

**`lib/bot-defense.ts`:** all three layers.

```ts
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
```

**`app/bot-fields.tsx`:** the hidden fields, rendered in both forms with `<BotFields />` as the first child of the `<form>`.

```tsx
import { formToken, HONEYPOT_FIELD } from "@/lib/bot-defense";

// Step 4: hidden fields added to the login and signup forms.
// - the honeypot: off-screen, skipped by keyboard and screen readers, so only bots fill it
// - ft: a signed timestamp from when the page was rendered
export default function BotFields() {
  return (
    <>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Leave this empty
          <input name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <input type="hidden" name="ft" value={formToken()} />
    </>
  );
}
```

**`lib/form-guard.ts`:** the checks shared by login and signup. (The `verifyAgentSignature` line belongs to step 5. Without it, `agent` is always `null`.)

```ts
import { problem } from "./problem";
import { checkForm, looksAutomated } from "./bot-defense";
import { verifyAgentSignature } from "./web-bot-auth";

// Steps 4 + 5: the checks shared by the login and signup forms.
// Returns a Response to send back if the request should be refused, otherwise
// the parsed form and the name of a verified agent (if the request was signed).
export async function guardForm(
  req: Request,
  page: "/login" | "/signup",
): Promise<{ refuse: Response } | { form: FormData; agent: string | null }> {
  // Step 5: a request signed by a trusted agent skips the browser-only checks.
  const agent = (await verifyAgentSignature(req))?.name ?? null;

  if (!agent) {
    const reason = looksAutomated(req);
    if (reason) {
      console.log(`[bot] blocked ${req.method} ${page}: ${reason}`);
      return {
        refuse: problem(
          403,
          "Automated logins are not allowed",
          "This form is for people. Agents should use an API key with the Notes API. See the docs link.",
          { llms_txt: "/llms.txt", reason },
        ),
      };
    }
  }

  const form = await req.formData();
  const result = checkForm(form);
  const back = (error: string) => Response.redirect(new URL(`${page}?error=${error}`, req.url), 303);

  // Don't tell a bot it hit the honeypot: answer exactly like a wrong password.
  if (result === "honeypot") return { refuse: back(page === "/login" ? "invalid" : "retry") };
  if (!agent && result !== "ok") return { refuse: back("retry") };

  return { form, agent };
}
```

**`app/api/auth/login/route.ts`**

```ts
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
```

`app/api/auth/signup/route.ts` gets the same `guardForm(req, "/signup")` call at the top, and both pages add `retry: "Please try again."` to their error messages.

**`scripts/attack-login.mjs`:** the pretend attacker.

```js
// Step 4: simulate a password-guessing bot that pretends to be a browser.
// It loads the login page (to get the timing token), waits, then fires many
// wrong passwords with browser-like headers. Watch the rate limit kick in.
//
//   node scripts/attack-login.mjs http://localhost:3000 demo@example.com 20
const [base = "http://localhost:3000", email = "demo@example.com", count = "20"] = process.argv.slice(2);

const browserHeaders = {
  "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  "Sec-Fetch-Site": "same-origin",
  Origin: base,
};

const page = await (await fetch(`${base}/login`, { headers: browserHeaders })).text();
const ft = page.match(/name="ft" value="([^"]+)"/)?.[1];
if (!ft) throw new Error("No timing token found. Is step 4 done?");
await new Promise((r) => setTimeout(r, 2100)); // wait out the "too fast" check

for (let i = 1; i <= Number(count); i++) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    redirect: "manual",
    headers: { ...browserHeaders, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email, password: `guess-${i}`, ft, website: "" }),
  });
  const note = res.status === 429 ? `rate limited, Retry-After ${res.headers.get("retry-after")}s` : res.headers.get("location");
  console.log(`attempt ${String(i).padStart(2)}: ${res.status} ${note ?? ""}`);
}
```

Why it's built this way:
- **Fetch Metadata** (`Sec-Fetch-Site`, `Sec-Fetch-Mode`, …) is set by the browser itself, and page JavaScript can't change it. A form post from our own page always says `same-origin`. That makes it a strong "is this a real browser on our page?" signal, and it also blocks cross-site form posts (CSRF).
- **Answer a honeypot hit like a wrong password.** If you say "bot detected", the bot author learns which field to skip.
- **The timing token is signed** so a bot can't make up an old timestamp, and it expires after an hour.
- **Check the rate limit *before* the password,** so a locked-out attacker gets no signal about whether a guess was right.
- **The lockout is temporary.** A permanent lockout would let anyone lock a victim out by typing wrong passwords. Real systems also add CAPTCHA or email unlock after repeated lockouts.
- **The 403 is helpful.** It tells a legitimate-but-lost agent exactly where to go (`/agents.md`). You're redirecting agents, not just blocking them.

### Discuss
- Run `attack-login.mjs` again: it fakes every header and passes layers 1 and 2, and only the rate limit stops it. **Header checks are speed bumps, not walls.** Step 5 is how you *know* who a bot is.
- `X-Forwarded-For` can be faked by the client. Only trust it when you're behind a proxy you control (Vercel, Cloudflare, nginx) that sets it.
- The timing token can be reused for an hour. How would you make it single-use? (Store used tokens, or tie them to a cookie.)
- In production, keep rate-limit counters in Redis or use your edge provider's rate limiting, so they're shared across servers.

### Learn more
- [OWASP Credential Stuffing Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Credential_Stuffing_Prevention_Cheat_Sheet.html)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html): login throttling and account lockout
- [OWASP Automated Threats to Web Applications](https://owasp.org/www-project-automated-threats-to-web-applications/)
- [web.dev: Protect your resources from attacks with Fetch Metadata](https://web.dev/articles/fetch-metadata)
- [MDN: Fetch metadata request headers](https://developer.mozilla.org/en-US/docs/Glossary/Fetch_metadata_request_header)
- [MDN: 429 Too Many Requests](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/429) and [Retry-After](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After)

---

## Step 5: Signed agent identity (extra, 20 min)

### Why
In step 4 a bot could pretend to be Chrome by copying headers. A User-Agent is just a claim. **Web Bot Auth** (an IETF draft, used by Cloudflare among others) lets an agent *prove* who it is. It signs each request with its private key using **HTTP Message Signatures (RFC 9421)**, and the site checks the signature against the agent's published public key. You can then let trusted agents in while still blocking everyone who only claims to be one.

### How a signed request looks

```
Signature-Agent: "https://agent.example"
Signature-Input: sig1=("@authority" "signature-agent");created=1733390000;expires=1733390060;keyid="ASSq…";alg="ed25519";tag="web-bot-auth"
Signature: sig1=:Base64Signature…:
```

The agent signed this text (the "signature base"):

```
"@authority": localhost:3000
"signature-agent": "https://agent.example"
"@signature-params": ("@authority" "signature-agent");created=1733390000;expires=1733390060;keyid="ASSq…";alg="ed25519";tag="web-bot-auth"
```

Signing `@authority` ties the signature to *our* host, so it can't be replayed against another site. `expires` limits how long it can be replayed against ours.

### Your task
1. Create a key pair for a pretend agent: `node scripts/agent-keygen.mjs "Workshop Agent"`. Put the printed entry in `trusted-agents.json` (a JSON array).
2. Write `verifyAgentSignature(req)`: parse `Signature-Input`, check `tag`, `alg`, `created` and `expires`, find the `keyid` in the allow-list, rebuild the signature base, and verify with Ed25519.
3. A verified agent skips the step 4 browser checks (but **not** the rate limit or the password). API calls know which agent made them.

### Done when

```bash
node scripts/agent-request.mjs POST http://localhost:3000/api/auth/login \
  --form "email=demo@example.com&password=demo1234" --unsigned     # 403 Forbidden

node scripts/agent-request.mjs POST http://localhost:3000/api/auth/login \
  --form "email=demo@example.com&password=demo1234"                # 303 → /notes
```

The server log shows `[agent] verified agent "Workshop Agent" logged in as demo@example.com`. Empty `trusted-agents.json` (`[]`) and the signed request is blocked again.

### Solution

**`lib/web-bot-auth.ts`**

```ts
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

// Step 5: signed agent identity, in the style of Web Bot Auth.
// The agent signs each request with its private key using HTTP Message
// Signatures (RFC 9421). We check the signature against public keys of agents
// we trust. Unlike a User-Agent string, a signature can't be faked.
//
// Headers an agent sends:
//   Signature-Agent: "https://agent.example"
//   Signature-Input: sig1=("@authority" "signature-agent");created=...;expires=...;keyid="...";alg="ed25519";tag="web-bot-auth"
//   Signature: sig1=:BASE64_SIGNATURE:
//
// In production you'd fetch the agent's keys from its key directory
// (/.well-known/http-message-signatures-directory). Here we keep an allow-list
// in trusted-agents.json, and parse only the simple, single-signature case.

type TrustedAgent = { name: string; keyid: string; jwk: crypto.JsonWebKey };

function trustedAgents(): TrustedAgent[] {
  const file = path.join(process.cwd(), "trusted-agents.json");
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
}

export async function verifyAgentSignature(req: Request): Promise<{ name: string } | null> {
  const input = req.headers.get("signature-input");
  const signature = req.headers.get("signature");
  if (!input || !signature) return null;

  // sig1=("@authority" "signature-agent");created=1;expires=2;keyid="x";alg="ed25519";tag="web-bot-auth"
  const m = input.match(/^([\w-]+)=(\(([^)]*)\)(.*))$/);
  if (!m) return null;
  const [, label, paramsValue, componentList, paramString] = m;
  const params = Object.fromEntries(
    [...paramString.matchAll(/;([\w-]+)=("([^"]*)"|\d+)/g)].map((p) => [p[1], p[3] ?? p[2]]),
  );
  if (params.tag !== "web-bot-auth" || params.alg !== "ed25519") return null;

  const now = Math.floor(Date.now() / 1000);
  if (!params.created || Number(params.created) > now + 60) return null; // from the future
  if (!params.expires || Number(params.expires) < now) return null; // expired: limits replay

  const agent = trustedAgents().find((a) => a.keyid === params.keyid);
  if (!agent) return null;

  // Rebuild the exact "signature base" the agent signed (RFC 9421 §2.5).
  const components = [...componentList.matchAll(/"([^"]+)"/g)].map((c) => c[1]);
  if (!components.includes("@authority")) return null; // must be bound to our host
  const lines: string[] = [];
  for (const c of components) {
    let value: string | null;
    if (c === "@authority") value = req.headers.get("host");
    else if (c === "@method") value = req.method;
    else if (c === "@path") value = new URL(req.url).pathname;
    else value = req.headers.get(c);
    if (value === null) return null;
    lines.push(`"${c}": ${value.trim()}`);
  }
  lines.push(`"@signature-params": ${paramsValue}`);

  const sig = signature.match(new RegExp(`^${label}=:([A-Za-z0-9+/=]+):$`));
  if (!sig) return null;

  const ok = crypto.verify(
    null,
    Buffer.from(lines.join("\n")),
    crypto.createPublicKey({ key: agent.jwk, format: "jwk" }),
    Buffer.from(sig[1], "base64"),
  );
  return ok ? { name: agent.name } : null;
}
```

**`scripts/agent-keygen.mjs`**

```js
// Step 5: create a key pair for a pretend agent.
// Writes the private key to agent-key.json (keep it secret) and prints the
// entry to add to trusted-agents.json so the site trusts this agent.
//
//   node scripts/agent-keygen.mjs "Workshop Agent"
import crypto from "node:crypto";
import fs from "node:fs";

const name = process.argv[2] ?? "Workshop Agent";
const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
const pub = publicKey.export({ format: "jwk" });

// keyid = the key's JWK thumbprint (RFC 7638): SHA-256 of its required members, in order.
const keyid = crypto
  .createHash("sha256")
  .update(JSON.stringify({ crv: pub.crv, kty: pub.kty, x: pub.x }))
  .digest("base64url");

fs.writeFileSync("agent-key.json", JSON.stringify({ name, keyid, jwk: privateKey.export({ format: "jwk" }) }, null, 2));
console.log("Private key written to agent-key.json\n");
console.log("Add this to trusted-agents.json (it's a JSON array):\n");
console.log(JSON.stringify({ name, keyid, jwk: pub }, null, 2));
```

**`scripts/agent-request.mjs`:** signs like an agent would.

```js
// Step 5: send an HTTP request signed like a Web Bot Auth agent.
//
//   node scripts/agent-request.mjs GET  http://localhost:3000/api/notes --header "Authorization: Bearer nk_..."
//   node scripts/agent-request.mjs POST http://localhost:3000/api/auth/login --form "email=demo@example.com&password=demo1234"
//   add --unsigned to send the same request without a signature
import crypto from "node:crypto";
import fs from "node:fs";

const [method, url, ...rest] = process.argv.slice(2);
if (!method || !url) {
  console.error("usage: node scripts/agent-request.mjs METHOD URL [--form a=b&c=d] [--json '{...}'] [--header 'K: V'] [--unsigned]");
  process.exit(1);
}

const headers = { "User-Agent": "WorkshopAgent/1.0 (+https://agent.example/about)" };
let body;
for (let i = 0; i < rest.length; i++) {
  if (rest[i] === "--form") { body = rest[++i]; headers["Content-Type"] = "application/x-www-form-urlencoded"; }
  else if (rest[i] === "--json") { body = rest[++i]; headers["Content-Type"] = "application/json"; }
  else if (rest[i] === "--header") { const [k, ...v] = rest[++i].split(":"); headers[k.trim()] = v.join(":").trim(); }
}

if (!rest.includes("--unsigned")) {
  const { keyid, jwk } = JSON.parse(fs.readFileSync("agent-key.json", "utf8"));
  const privateKey = crypto.createPrivateKey({ key: jwk, format: "jwk" });
  const authority = new URL(url).host;
  const signatureAgent = '"https://agent.example"';
  const created = Math.floor(Date.now() / 1000);
  const params = `("@authority" "signature-agent");created=${created};expires=${created + 60};keyid="${keyid}";alg="ed25519";tag="web-bot-auth"`;

  // The signature base (RFC 9421 §2.5): one line per covered component, then the params.
  const base = [`"@authority": ${authority}`, `"signature-agent": ${signatureAgent}`, `"@signature-params": ${params}`].join("\n");
  const signature = crypto.sign(null, Buffer.from(base), privateKey).toString("base64");

  headers["Signature-Agent"] = signatureAgent;
  headers["Signature-Input"] = `sig1=${params}`;
  headers["Signature"] = `sig1=:${signature}:`;
}

const res = await fetch(url, { method, headers, body, redirect: "manual" });
console.log(`${res.status} ${res.statusText}`);
const location = res.headers.get("location");
if (location) console.log(`Location: ${location}`);
const text = await res.text();
if (text) console.log(text.slice(0, 800));
```

It's wired in at two places you've already seen: `guardForm()` in `lib/form-guard.ts` skips the browser checks for a verified agent, and `authenticate()` in `lib/request-auth.ts` records `caller.agent` so API actions can be logged per agent.

Why it's built this way:
- **Ed25519** keys are small and fast, and signatures can't be forged without the private key.
- **`keyid` is the JWK thumbprint (RFC 7638)**, a stable ID computed from the public key itself.
- **Identity is not permission.** A verified agent still needs the user's password or API key. The signature only proves *which agent* is knocking, so you can treat it differently: let it past bot checks, give it higher rate limits, log it by name.
- **In production,** don't hand-roll the parser. Fetch the agent's keys from its directory (`/.well-known/http-message-signatures-directory` on the `Signature-Agent` host), cache them, and use a tested RFC 9421 library or your CDN's built-in verification.

### Learn more
- [Cloudflare blog: Forget IPs, using cryptography to verify bot and agent traffic](https://blog.cloudflare.com/web-bot-auth/)
- [Cloudflare docs: Web Bot Auth](https://developers.cloudflare.com/bots/reference/bot-verification/web-bot-auth/)
- [IETF draft: HTTP Message Signatures for automated traffic (architecture)](https://datatracker.ietf.org/doc/draft-meunier-web-bot-auth-architecture/)
- [RFC 9421: HTTP Message Signatures](https://www.rfc-editor.org/rfc/rfc9421)
- [RFC 7638: JWK Thumbprint](https://www.rfc-editor.org/rfc/rfc7638)
- [RFC 8032: Ed25519](https://www.rfc-editor.org/rfc/rfc8032)

---

## Wrap-up (10 min)

Ask your agent the step 0 question again:

> Visit http://localhost:3000. What does this site do? How would you add a note for me programmatically?

Compare the two answers. Then go through the checklist.

### Agent-ready checklist
- [ ] `/llms.txt` describes the site and links to docs for agents
- [ ] `robots.txt` says where automated clients may go
- [ ] Every page has a clear title and description; forms are accessible
- [ ] A getting-started guide for agents, in markdown, with examples and an error table
- [ ] An OpenAPI description of the API
- [ ] Agents use scoped, revocable keys, never the user's password
- [ ] Errors say what went wrong *and what to do next*
- [ ] The human login is protected: browser checks, honeypot, timing, rate limits
- [ ] Bots that are refused are pointed to the right way in
- [ ] Trusted agents can prove their identity with signatures

### Where to go next
- **OAuth device flow** instead of copy-pasting keys
- **An MCP server** wrapping the notes API, so agents get ready-made tools
- **An agent activity log:** which key or agent did what, and when, visible to the user
- **Per-key rate limits** and usage dashboards
