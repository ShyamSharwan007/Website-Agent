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
