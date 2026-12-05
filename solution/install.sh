#!/usr/bin/env bash
# One-step setup for the Notes starter: checks Node, installs packages,
# writes .env.local and creates the SQLite database with a demo user.
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\033[1m==> %s\033[0m\n' "$1"; }

# 1. Node.js 20.9 or newer (required by Next.js 16)
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed. Install Node 20.9+ from https://nodejs.org (or with nvm) and run this again." >&2
  exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=9)?0:1)'; then
  echo "Node.js $(node -v) is too old. Next.js 16 needs Node 20.9 or newer." >&2
  exit 1
fi
say "Using Node $(node -v), npm $(npm -v)"

# 2. Packages
say "Installing packages"
if [ -f package-lock.json ]; then npm ci; else npm install; fi

# 3. Environment file (kept out of git)
if [ ! -f .env.local ]; then
  say "Writing .env.local"
  secret=$(node -e 'console.log(require("crypto").randomBytes(32).toString("hex"))')
  cat > .env.local <<ENV
# Used to sign values the server must be able to trust later (see workshop step 4).
SESSION_SECRET=$secret
ENV
else
  say ".env.local already exists, leaving it alone"
fi

# 4. Database
say "Creating the SQLite database"
node scripts/init-db.mjs

cat <<'DONE'

All set. Start the app with:

  npm run dev

Then open http://localhost:3000 and log in with:

  email:    demo@example.com
  password: demo1234

DONE
