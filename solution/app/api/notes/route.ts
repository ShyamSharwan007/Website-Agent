import { NextResponse } from "next/server";
import { db, type Note } from "@/lib/db";
import { authenticate } from "@/lib/request-auth";
import { problem } from "@/lib/problem";

// JSON notes API. Accepts the browser session cookie (the UI) or an API key (agents).

export async function GET(req: Request) {
  const { caller, error } = await authenticate(req, "notes:read");
  if (error) return error;

  const notes = db
    .prepare("SELECT id, title, body, created_at, updated_at FROM notes WHERE user_id = ? ORDER BY id DESC")
    .all(caller.userId) as Note[];
  return NextResponse.json({ notes });
}

export async function POST(req: Request) {
  const { caller, error } = await authenticate(req, "notes:write");
  if (error) return error;

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const body = typeof input?.body === "string" ? input.body : "";
  if (!title) return problem(400, "Invalid note", "Send JSON like {\"title\": \"...\", \"body\": \"...\"}. title is required.");

  const note = db
    .prepare(
      "INSERT INTO notes (user_id, title, body) VALUES (?, ?, ?) RETURNING id, title, body, created_at, updated_at",
    )
    .get(caller.userId, title, body) as Note;
  if (caller.agent) console.log(`[agent] ${caller.agent} created note ${note.id}`);
  return NextResponse.json({ note }, { status: 201 });
}
