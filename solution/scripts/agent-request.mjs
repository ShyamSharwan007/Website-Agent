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
