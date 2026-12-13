"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Menu, X } from "lucide-react";
import { api, type User } from "@/lib/api";

export function Header() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api<{ user: User }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null));
  }, []);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="Konserku beranda">
          <span className="brand-mark">K</span>
          <span>
            konserku<span className="brand-dot">.</span>
          </span>
        </Link>
        <button
          className="mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label={menuOpen ? "Tutup navigasi" : "Buka navigasi"}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={menuOpen ? "main-nav is-open" : "main-nav"}>
          <Link href="/konser" onClick={() => setMenuOpen(false)}>
            Jelajahi konser
          </Link>
          {user ? (
            <>
              <Link href="/akun">Tiket saya</Link>
              {user.role !== "customer" && <Link href="/dashboard">Dashboard</Link>}
              <button className="nav-logout" onClick={logout}>
                Keluar
              </button>
              <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
            </>
          ) : (
            <>
              <Link href="/login">Masuk</Link>
              <Link className="button button-dark button-small" href="/register">
                Daftar gratis
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
