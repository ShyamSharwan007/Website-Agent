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
