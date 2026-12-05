import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import NotesClient from "./notes-client";

export default async function NotesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <section className="stack">
      <h1>My notes</h1>
      <NotesClient />
    </section>
  );
}
