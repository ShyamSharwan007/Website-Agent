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
