# Workshop: Make a website agent-ready

**Format:** 2–3 hours, for developers who know JS/React basics. Attendees get a starter app and a handout; the facilitator live-codes alongside.

**Outcome:** by the end, an AI agent given only the site's URL can learn what the site does, find out how to get access, and manage a user's notes with a scoped key. Unknown bots trying to log in through the browser form are blocked and pointed to the proper way in.

---

## Part A: the starter app (what attendees clone)

A small notes app: Next.js (App Router, TypeScript), SQLite, and a login we write ourselves.

| Piece | Details |
|---|---|
| Pages | `/` (landing), `/signup`, `/login`, `/notes` (protected: list, add, edit, delete), `/logout` |
| Auth | `bcryptjs` password hashes, random session id in an httpOnly cookie, `sessions` table in SQLite |
| DB | `better-sqlite3`, a single `data/app.db` file; tables `users`, `sessions`, `notes` |
| API | `GET/POST /api/notes`, `PATCH/DELETE /api/notes/[id]`, **cookie auth only** (used by the UI) |
| `install.sh` | Checks Node ≥ 20, runs `npm install`, writes `.env` (random `SESSION_SECRET`), creates and seeds the DB with a demo user and a few notes, prints `npm run dev` and the demo login |

On purpose, the starter has **no** llms.txt, no docs for agents, no API keys and no bot defense. Those gaps are the workshop.

---

## Part B: the workshop steps

Each step has a goal, what to build, and a **"done when"** check.

### Step 0: Set up (15 min)
- Run `./install.sh`, then `npm run dev`, then log in as the demo user and add a note.
- **Ask an agent first:** point an agent (Claude Code, ChatGPT, etc.) at `http://localhost:3000` and ask "what does this site do and how would you add a note?" Save its answer to compare with at the end.

### Step 1: Make the site understandable to agents (25 min)
- Add `/llms.txt`: what the site is, the key pages, and links to the agent docs (empty for now).
- Add `robots.txt` with a clear policy: which paths agents may read and which they should avoid (`/login`).
- Give every page a real `<title>` and meta description, and use clear HTML (labelled forms, real buttons).
- **Done when:** `curl localhost:3000/llms.txt` returns it, and an agent given only that file can describe the site correctly.

### Step 2: Help agents get started (35 min)
- Add an `/agents` getting-started page, also served as markdown at `/agents.md`. It covers how to get a key, where to send it, and the main things an agent can do, with example calls.
- Add `/openapi.json` describing the notes API.
- Link both from `llms.txt`.
- **Done when:** an agent given only the site URL can explain the steps to create a note through the API.

### Step 3: Give agents their own key (35 min)
- Add an `api_keys` table: only a hash of the key is stored, plus a short prefix shown to the user, scopes (`notes:read`, `notes:write`), `last_used_at` and `revoked_at`.
- Add a `/settings/keys` page where a user creates a key (shown once), sees their keys and revokes one.
- The notes API now accepts `Authorization: Bearer <key>` as well as the session cookie, and checks scopes.
- Errors are written for agents: a 401 or 403 returns JSON saying what's missing, plus a link to `/agents`.
- **Done when:** `curl` with a read-only key can list notes but gets 403 on POST, and a revoked key gets 401.

### Step 4: Stop unwanted bots (40 min)
1. **Rate limit and lockout:** a `login_attempts` table. Limit attempts per IP and per account (for example 5 a minute), then lock for 15 minutes and return 429 with `Retry-After`.
2. **Honeypot and timing check:** a hidden form field that people never fill in, and a signed timestamp in the form that rejects anything submitted in under about 2 s.
3. **Block bots at the browser login:** on `POST /login`, refuse requests that look automated (missing or bot user agents, missing headers a browser always sends). Reply with 403 and a pointer to `/agents` ("agents: use an API key").
- **Done when:** a script sending 20 bad logins gets 429s; `curl -X POST /login` is refused with the pointer; normal browser login still works.

### Step 5: Signed agent identity (stretch, about 20 min)
- Verify known agents with **HTTP Message Signatures** (RFC 9421, in the style of Web Bot Auth): the agent signs each request, and the site checks the signature against a list of allowed agents' public keys.
- A verified agent passes the step 4 bot block and is logged as "verified agent X".
- A small `sign-request` script is provided so attendees can act as a verified agent.
- **Done when:** a signed request is accepted and labelled; the same request unsigned is blocked.

### Wrap-up (10 min)
- Run the step 0 agent prompt again and compare the answers.
- **"Agent-ready site" checklist:** llms.txt, agent docs, OpenAPI, scoped keys, errors written for agents, rate limits, a front door only for people, signed identity.
- Ideas to take further: device-code approval, an MCP server, a log of what each agent did.

**Timing:** 15 + 25 + 35 + 35 + 40 + 10 = about 2 h 40 m (plus 20 min if step 5 runs).

---

## What was built

```
task/
  WORKSHOP-PLAN.md   ← this file
  HANDOUT.md         ← attendee guide: every step's task, done-when check, full solution, explanation and links
  starter/           ← Part A app + install.sh (what attendees get)
  solution/          ← the finished app with steps 1–5 (facilitator reference; HANDOUT code comes from here)
```

Decided: the handout includes full solutions and explanations; latest Next.js (16.5); seeded demo user `demo@example.com` / `demo1234`.
