import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { revokeApiKey } from "@/lib/api-keys";

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const { id } = await params;
  if (!revokeApiKey(user.id, Number(id))) return NextResponse.json({ error: "Key not found" }, { status: 404 });
  return new NextResponse(null, { status: 204 });
}
