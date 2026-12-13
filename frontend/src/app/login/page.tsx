"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      const next = new URLSearchParams(window.location.search).get("next");
      window.location.assign(next?.startsWith("/") ? next : "/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat masuk.");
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
        <span className="eyebrow eyebrow-dark">SELAMAT DATANG KEMBALI</span>
        <h1>Masuk ke akunmu.</h1>
        <p className="muted">Tiket dan momen konsermu ada di sini.</p>
        <form className="form-stack" onSubmit={submit}>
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
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
            />
          </label>
          <Link className="forgot-link" href="/forgot-password">Lupa password?</Link>
          {error && <div className="notice notice-error">{error}</div>}
          <Button type="submit" disabled={busy} className="button button-dark button-full">
            {busy ? "Memproses..." : "Masuk ke akun →"}
          </Button>
        </form>
        <p className="auth-switch">
          Belum punya akun? <Link href="/register">Daftar sekarang</Link>
        </p>
      </div>
    </main>
  );
}
