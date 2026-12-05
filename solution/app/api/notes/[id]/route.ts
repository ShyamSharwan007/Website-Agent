import { NextResponse } from "next/server";
import { db, type Note } from "@/lib/db";
import { authenticate } from "@/lib/request-auth";
import { problem } from "@/lib/problem";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () => problem(404, "Note not found", "No note with that id belongs to this user. List notes with GET /api/notes.");

export async function PATCH(req: Request, { params }: Ctx) {
  const { caller, error } = await authenticate(req, "notes:write");
  if (error) return error;
  const { id } = await params;

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : undefined;
  const body = typeof input?.body === "string" ? input.body : undefined;
  if (title === "") return problem(400, "Invalid note", "title cannot be empty.");

  const note = db
    .prepare(
      `UPDATE notes SET title = COALESCE(?, title), body = COALESCE(?, body), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? RETURNING id, title, body, created_at, updated_at`,
    )
    .get(title ?? null, body ?? null, Number(id), caller.userId) as Note | undefined;
  if (!note) return notFound();
  return NextResponse.json({ note });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const { caller, error } = await authenticate(req, "notes:write");
  if (error) return error;
  const { id } = await params;

  const { changes } = db.prepare("DELETE FROM notes WHERE id = ? AND user_id = ?").run(Number(id), caller.userId);
  if (!changes) return notFound();
  return new NextResponse(null, { status: 204 });
}
