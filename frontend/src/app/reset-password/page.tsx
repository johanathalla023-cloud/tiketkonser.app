import Link from "next/link";

export default function ResetPasswordPage() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand" href="/"><span className="brand-mark">K</span><span>konserku<span className="brand-dot">.</span></span></Link>
        <span className="eyebrow eyebrow-dark">RESET PASSWORD</span>
        <h1>Reset password belum tersedia.</h1>
        <p className="muted">Layanan email untuk tautan reset belum diaktifkan. Hubungi pengelola akun untuk bantuan.</p>
        <Link className="button button-dark button-full" href="/login">Kembali ke halaman masuk</Link>
      </section>
    </main>
  );
}
