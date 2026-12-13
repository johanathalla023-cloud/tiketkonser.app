"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) });
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat membuat akun.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <div className="auth-card">
        <Link className="brand" href="/">
          <span className="brand-mark">K</span>
          <span>
            konserku<span className="brand-dot">.</span>
          </span>
        </Link>
        <span className="eyebrow eyebrow-dark">MULAI PETUALANGANMU</span>
        <h1>
          Jangan lewatkan
          <br />
          momen berikutnya.
        </h1>
        <p className="muted">Buat akun gratis untuk memesan tiket konser.</p>
        <form className="form-stack" onSubmit={submit}>
          <label>
            Nama lengkap
            <input
              autoComplete="name"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama kamu"
            />
          </label>
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
            />
          </label>
          {error && <div className="notice notice-error">{error}</div>}
          <Button type="submit" disabled={busy} className="button button-dark button-full">
            {busy ? "Membuat akun..." : "Buat akun →"}
          </Button>
        </form>
        <p className="auth-switch">
          Sudah punya akun? <Link href="/login">Masuk</Link>
        </p>
      </div>
    </main>
  );
}
