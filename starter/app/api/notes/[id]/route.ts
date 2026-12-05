import { NextResponse } from "next/server";
import { db, type Note } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const { id } = await params;

  const input = await req.json().catch(() => null);
  const title = typeof input?.title === "string" ? input.title.trim() : undefined;
  const body = typeof input?.body === "string" ? input.body : undefined;
  if (title === "") return NextResponse.json({ error: "title cannot be empty" }, { status: 400 });

  const note = db
    .prepare(
      `UPDATE notes SET title = COALESCE(?, title), body = COALESCE(?, body), updated_at = datetime('now')
       WHERE id = ? AND user_id = ? RETURNING id, title, body, created_at, updated_at`,
    )
    .get(title ?? null, body ?? null, Number(id), user.id) as Note | undefined;
  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  return NextResponse.json({ note });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const { id } = await params;

  const { changes } = db.prepare("DELETE FROM notes WHERE id = ? AND user_id = ?").run(Number(id), user.id);
  if (!changes) return NextResponse.json({ error: "Note not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
