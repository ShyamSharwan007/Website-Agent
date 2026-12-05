import Link from "next/link";

export default function Home() {
  return (
    <section className="stack">
      <h1>Notes</h1>
      <p>A tiny place to write things down. Sign up, log in, and keep a private list of notes.</p>
      <div className="row">
        <Link href="/signup" className="button">Create an account</Link>
        <Link href="/login">I already have one</Link>
      </div>
    </section>
  );
}
