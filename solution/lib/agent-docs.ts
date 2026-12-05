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
