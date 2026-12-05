"use client";

import { useEffect, useState } from "react";

type Note = { id: number; title: string; body: string; updated_at: string };

// The UI talks to the same JSON API an agent will use later (/api/notes).
export default function NotesClient() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/notes");
    if (res.ok) setNotes((await res.json()).notes);
    else setError("Could not load notes.");
  }

  useEffect(() => {
    load();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch(editing ? `/api/notes/${editing}` : "/api/notes", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    if (!res.ok) return setError((await res.json()).error ?? "Could not save.");
    setTitle("");
    setBody("");
    setEditing(null);
    load();
  }

  async function remove(id: number) {
    await fetch(`/api/notes/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="stack">
      <form onSubmit={save} className="card stack">
        <label>
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          Body
          <textarea value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button type="submit">{editing ? "Save changes" : "Add note"}</button>
          {editing && (
            <button type="button" className="secondary" onClick={() => { setEditing(null); setTitle(""); setBody(""); }}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {notes === null && <p className="muted">Loading…</p>}
      {notes?.length === 0 && <p className="muted">No notes yet.</p>}
      {notes?.map((n) => (
        <article key={n.id} className="card note">
          <div>
            <h3>{n.title}</h3>
            {n.body && <p>{n.body}</p>}
          </div>
          <div className="row">
            <button className="link" onClick={() => { setEditing(n.id); setTitle(n.title); setBody(n.body); }}>
              Edit
            </button>
            <button className="danger" onClick={() => remove(n.id)}>Delete</button>
          </div>
        </article>
      ))}
    </div>
  );
}
