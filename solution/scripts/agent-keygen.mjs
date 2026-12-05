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
