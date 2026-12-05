import { NextResponse } from "next/server";
import { db, type Note } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// JSON API used by the notes page. In the starter it only accepts the
// browser's session cookie. (Step 3 adds API keys for agents.)

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const notes = db
    .prepare("SELECT id, title, body, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY id DESC")
    .all(user.id) as Note[];
  return NextResponse.json({ notes });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body : "";
  if (!title) return NextResponse.json({ error: "title is required" }, { status: 400 });

  const note = db
    .prepare(
      "INSERT INTO notes (user_id, title, body) VALUES (?, ?, ?) RETURNING id, title, body, created_at, updated_at",
    )
    .get(user.id, title, body) as Note;
  return NextResponse.json({ note }, { status: 201 });
}
