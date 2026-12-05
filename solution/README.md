# Notes: finished workshop solution

The starter app with all five workshop steps done. Use it as the facilitator's
reference, or to catch up if you fall behind. Every code block in `../HANDOUT.md`
comes from these files.

```bash
./install.sh
npm run dev
```

| Step | Files |
|---|---|
| 1. Understandable | `app/llms.txt/route.ts`, `app/robots.ts`, metadata in `app/layout.tsx` and pages |
| 2. Onboarding | `lib/agent-docs.ts`, `app/agents/`, `app/agents.md/`, `lib/openapi.ts`, `app/openapi.json/` |
| 3. API keys | `lib/api-keys.ts`, `lib/request-auth.ts`, `lib/problem.ts`, `app/api/keys/`, `app/settings/keys/` |
| 4. Bot defense | `lib/bot-defense.ts`, `lib/form-guard.ts`, `app/bot-fields.tsx`, `scripts/attack-login.mjs` |
| 5. Signed agents | `lib/web-bot-auth.ts`, `trusted-agents.json`, `scripts/agent-keygen.mjs`, `scripts/agent-request.mjs` |
