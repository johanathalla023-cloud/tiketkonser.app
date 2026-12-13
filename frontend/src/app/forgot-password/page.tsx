"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Pemulihan password belum tersedia.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark">K</span><span>konserku<span className="brand-dot">.</span></span></Link>
        <span className="eyebrow eyebrow-dark">BANTUAN AKUN</span>
        <h1>Lupa password?</h1>
        <p className="muted">Pemulihan melalui email belum diaktifkan. Hubungi pengelola untuk bantuan mengatur ulang password.</p>
        <form className="form-stack" onSubmit={submit}>
          <label>Email akun<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nama@email.com" /></label>
          {message && <div className="notice notice-error">{message}</div>}
          <button className="button button-dark button-full" disabled={busy}>{busy ? "Memeriksa..." : "Periksa ketersediaan pemulihan"}</button>
        </form>
        <p className="auth-switch"><Link href="/login">← Kembali ke halaman masuk</Link></p>
      </section>
    </main>
  );
}
