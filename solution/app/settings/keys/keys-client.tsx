"use client";

import { useEffect, useState } from "react";

type ApiKey = {
  id: number;
  name: string;
  prefix: string;
  scopes: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
};

export default function KeysClient() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [write, setWrite] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const res = await fetch("/api/keys");
    if (res.ok) setKeys((await res.json()).keys);
  }
  useEffect(() => {
    load();
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const scopes = write ? ["notes:read", "notes:write"] : ["notes:read"];
    const res = await fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, scopes }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Could not create the key.");
    setNewKey(data.key);
    setName("");
    load();
  }

  async function revoke(id: number) {
    await fetch(`/api/keys/${id}`, { method: "DELETE" });
    load();
  }

  return (
    <div className="stack">
      <form onSubmit={create} className="card stack">
        <label>
          Key name (which agent is it for?)
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="My assistant" required />
        </label>
        <label className="row" style={{ flexDirection: "row" }}>
          <input type="checkbox" checked={write} onChange={(e) => setWrite(e.target.checked)} />
          Allow changes (notes:write). Without this the key can only read.
        </label>
        {error && <p className="error">{error}</p>}
        <div>
          <button type="submit">Create key</button>
        </div>
      </form>

      {newKey && (
        <div className="card stack">
          <strong>Copy this key now. It won&apos;t be shown again.</strong>
          <code className="key">{newKey}</code>
        </div>
      )}

      <table>
        <thead>
          <tr><th>Name</th><th>Key</th><th>Scopes</th><th>Last used</th><th></th></tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k.id} className={k.revoked_at ? "muted" : ""}>
              <td>{k.name}</td>
              <td><code>{k.prefix}…</code></td>
              <td>{k.scopes}</td>
              <td>{k.last_used_at ?? "never"}</td>
              <td>
                {k.revoked_at ? "revoked" : <button className="danger" onClick={() => revoke(k.id)}>Revoke</button>}
              </td>
            </tr>
          ))}
          {!keys.length && (
            <tr><td colSpan={5} className="muted">No keys yet.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
