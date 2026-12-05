# Notes starter

A small notes app for the "Make a website agent-ready" workshop.

- Next.js 16 (App Router, TypeScript)
- SQLite through `better-sqlite3` (one file: `data/app.db`)
- Login written by hand: bcrypt password hashes plus a session cookie

## Run it

```bash
./install.sh
npm run dev
```

Open http://localhost:3000 and log in as `demo@example.com` / `demo1234`.

## Where things are

| Path | What it does |
|---|---|
| `db/schema.sql` | Tables: `users`, `sessions`, `notes` |
| `lib/db.ts` | Opens the database |
| `lib/auth.ts` | Password hashing, sessions, `getCurrentUser()` |
| `app/api/auth/*` | Signup, login and logout (plain HTML form posts) |
| `app/api/notes/*` | JSON notes API, used by the notes page (cookie only) |
| `app/notes/` | The notes page |
| `scripts/init-db.mjs` | Creates the database and the demo user |

To start over with a fresh database: `rm -rf data && npm run db:init`.

The workshop steps are in `../HANDOUT.md`.
