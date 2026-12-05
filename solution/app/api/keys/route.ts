import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createApiKey, listApiKeys, SCOPES, type Scope } from "@/lib/api-keys";

// Step 3: managing keys needs the browser session. An API key can never create
// more keys, so a leaked key can't be used to keep access after it's revoked.

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  return NextResponse.json({ keys: listApiKeys(user.id) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const input = await req.json().catch(() => null);
  const name = typeof input?.name === "string" ? input.name.trim().slice(0, 60) : "";
  const scopes: Scope[] = Array.isArray(input?.scopes)
    ? SCOPES.filter((s) => input.scopes.includes(s))
    : [];
  if (!name) return NextResponse.json({ error: "Give the key a name" }, { status: 400 });
  if (!scopes.length) return NextResponse.json({ error: "Choose at least one scope" }, { status: 400 });

  const { key, row } = createApiKey(user.id, name, scopes);
  // The only time the full key is ever returned.
  return NextResponse.json({ key, apiKey: row }, { status: 201 });
}
