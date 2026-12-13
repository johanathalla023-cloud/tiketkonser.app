"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { api, formatDate, formatRupiah, type User, type UserOrder } from "@/lib/api";

type Ticket = {
  id: number;
  code: string;
  status: string;
  checked_in_at: string | null;
  title: string;
  starts_at: string;
  venue: string;
  city: string;
  ticket_type: string;
  order_id: number;
};
type AccountTab = "overview" | "tickets" | "orders" | "payments" | "profile" | "settings";
const tabs: Array<{ id: AccountTab; label: string }> = [
  { id: "overview", label: "Ringkasan akun" },
  { id: "tickets", label: "Tiket saya" },
  { id: "orders", label: "Riwayat pesanan" },
  { id: "payments", label: "Riwayat pembayaran" },
  { id: "profile", label: "Profil" },
  { id: "settings", label: "Pengaturan akun" },
];

export default function AccountPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [tab, setTab] = useState<AccountTab>("overview");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (tabs.some((item) => item.id === requestedTab)) setTab(requestedTab as AccountTab);
    if (new URLSearchParams(window.location.search).get("payment") === "success") {
      setNotice("Pembayaran sedang dikonfirmasi. E-ticket akan muncul setelah notifikasi Midtrans diterima.");
    }

    let cancelled = false;
    async function loadAccount() {
      try {
        const { user: account } = await api<{ user: User }>("/auth/me");
        if (cancelled) return;
        setUser(account);
        setName(account.name);
        setEmail(account.email);
        const [ticketResult, orderResult] = await Promise.allSettled([
          api<{ tickets: Ticket[] }>("/tickets/mine"),
          api<{ orders: UserOrder[] }>("/orders/mine"),
        ]);
        if (cancelled) return;
        if (ticketResult.status === "fulfilled") setTickets(ticketResult.value.tickets);
        else setError(ticketResult.reason instanceof Error ? ticketResult.reason.message : "Tiket tidak dapat dimuat.");
        if (orderResult.status === "fulfilled") setOrders(orderResult.value.orders);
        else setError(orderResult.reason instanceof Error ? orderResult.reason.message : "Pesanan tidak dapat dimuat.");
      } catch {
        if (!cancelled) router.replace(`/login?next=${encodeURIComponent("/akun")}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAccount();
    return () => { cancelled = true; };
  }, [router]);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await api<{ user: User }>("/auth/me", {
        method: "PATCH",
        body: JSON.stringify({ name, email }),
      });
      setUser(result.user);
      setNotice("Profil berhasil diperbarui.");
    } catch (err) { setError(err instanceof Error ? err.message : "Profil gagal diperbarui."); }
    finally { setBusy(false); }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      await api("/auth/me/password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword(""); setNewPassword("");
      setNotice("Password berhasil diperbarui. Sesi lain telah dinonaktifkan.");
    } catch (err) { setError(err instanceof Error ? err.message : "Password gagal diperbarui."); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="page-wrap"><div className="empty-state">Memuat akun...</div></main>;
  if (!user) return <main className="page-wrap"><div className="notice notice-error">{error || "Silakan masuk untuk melihat akun."}</div></main>;

  const paidOrders = orders.filter((order) => order.status === "paid");
  const pendingOrders = orders.filter((order) => order.status === "pending");
  const currentTab = tabs.find((item) => item.id === tab)?.label ?? "Akun saya";

  return (
    <main className="account-dashboard">
      <aside className="account-sidebar">
        <Link href="/" className="brand"><span className="brand-mark">K</span><span>konserku<span className="brand-dot">.</span></span></Link>
        <div className="account-user"><span className="avatar">{user.name[0]?.toUpperCase()}</span><div><strong>{user.name}</strong><small>{user.email}</small></div></div>
        <span className="sidebar-label">AKUN SAYA</span>
        <nav>{tabs.map((item) => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => { setTab(item.id); setError(""); setNotice(""); }}>{item.label}</button>)}</nav>
        <Link className="sidebar-back" href="/bantuan">Pusat bantuan →</Link>
      </aside>
      <section className="account-main">
        <header className="account-top"><div><span className="eyebrow eyebrow-dark">RUANG KONSERKU</span><h1>{currentTab}</h1></div><Link className="button button-outline button-small" href="/konser">Jelajahi konser</Link></header>
        {error && <div className="notice notice-error">{error}<button onClick={() => setError("")}>×</button></div>}
        {notice && <div className="notice notice-success">{notice}<button onClick={() => setNotice("")}>×</button></div>}

        {tab === "overview" && <>
          <div className="account-welcome"><div><span className="eyebrow">MOMEN LIVE MILIKMU</span><h2>Hai, {user.name.split(" ")[0]}.</h2><p>Semua tiket dan pesanan konsermu, dalam satu tempat.</p></div><span>✳</span></div>
          <div className="account-stats"><div><span>TIKET AKTIF</span><strong>{tickets.filter((ticket) => ticket.status === "valid").length}</strong></div><div><span>PESANAN MENUNGGU</span><strong>{pendingOrders.length}</strong></div><div><span>KONSER SELESAI DIBAYAR</span><strong>{paidOrders.length}</strong></div></div>
          <section className="account-panel"><div className="section-heading"><div><h2>Tiket berikutnya</h2><p>Jangan lupa siapkan QR code saat tiba di venue.</p></div><button className="text-button" onClick={() => setTab("tickets")}>Semua tiket →</button></div>
            {tickets.filter((ticket) => ticket.status === "valid").slice(0, 3).map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)}
            {!tickets.some((ticket) => ticket.status === "valid") && <div className="table-empty">Belum ada tiket aktif. <Link href="/konser">Cari konser →</Link></div>}
          </section>
          <section className="account-panel"><div className="section-heading"><div><h2>Pesanan terakhir</h2><p>Status pembayaran dan tiketmu.</p></div><button className="text-button" onClick={() => setTab("orders")}>Semua pesanan →</button></div><OrderList orders={orders.slice(0, 4)} /></section>
        </>}

        {tab === "tickets" && <section className="account-panel"><div className="section-heading"><div><h2>Tiket saya</h2><p>Tampilkan QR code dan detail tiket saat masuk venue.</p></div></div>{tickets.length ? tickets.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />) : <EmptyAccount text="Belum ada e-ticket. Tiket terbit setelah pembayaran berhasil." />}</section>}
        {tab === "orders" && <section className="account-panel"><div className="section-heading"><div><h2>Riwayat pesanan</h2><p>Semua pemesanan tiket konsermu.</p></div></div><OrderList orders={orders} /></section>}
        {tab === "payments" && <section className="account-panel"><div className="section-heading"><div><h2>Riwayat pembayaran</h2><p>Transaksi yang telah dikonfirmasi oleh Midtrans.</p></div></div>{paidOrders.length ? <div className="table-scroll"><table><thead><tr><th>Transaksi</th><th>Konser</th><th>Metode</th><th>Tanggal</th><th>Total</th></tr></thead><tbody>{paidOrders.map((order) => <tr key={order.id}><td>#{order.id}<small>{order.transaction_id ?? "Midtrans"}</small></td><td>{order.title}<small>{order.ticket_type} × {order.quantity}</small></td><td>{order.payment_type ?? "Midtrans"}</td><td>{formatDate(order.paid_at ?? order.created_at)}</td><td>{formatRupiah(order.total_amount)}</td></tr>)}</tbody></table></div> : <EmptyAccount text="Riwayat pembayaran akan muncul setelah transaksi berhasil." />}</section>}
        {tab === "profile" && <section className="account-panel"><div className="section-heading"><div><h2>Informasi profil</h2><p>Perbarui nama dan email akunmu.</p></div></div><form className="account-form" onSubmit={saveProfile}><label>Nama lengkap<input required minLength={2} value={name} onChange={(event) => setName(event.target.value)} /></label><label>Alamat email<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><button className="button button-dark" disabled={busy}>{busy ? "Menyimpan..." : "Simpan profil"}</button></form></section>}
        {tab === "settings" && <section className="account-panel"><div className="section-heading"><div><h2>Keamanan akun</h2><p>Gunakan password yang kuat dan tidak dipakai di tempat lain.</p></div></div><form className="account-form" onSubmit={savePassword}><label>Password saat ini<input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label><label>Password baru<input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label><button className="button button-dark" disabled={busy}>{busy ? "Memperbarui..." : "Perbarui password"}</button></form><div className="account-help-link"><Link href="/forgot-password">Lupa password? →</Link></div></section>}
      </section>
    </main>
  );
}

function TicketCard({ ticket }: { ticket: Ticket }) {
  return (
    <article className="ticket-card account-ticket-card">
      <div className="ticket-main"><span className="status-pill">{ticket.status === "valid" ? "SIAP DIGUNAKAN" : ticket.status === "used" ? "SUDAH DIGUNAKAN" : ticket.status.toUpperCase()}</span><h2>{ticket.title}</h2><p>{ticket.ticket_type} · {formatDate(ticket.starts_at)} · {ticket.venue}, {ticket.city}</p><span className="ticket-code">Ticket ID #{ticket.id} · {ticket.code}</span></div>
      <div className={`qr-box ${ticket.status !== "valid" ? "qr-used" : ""}`}><QRCodeSVG value={ticket.code} size={130} level="M" />{ticket.status !== "valid" && <span>SUDAH DIGUNAKAN</span>}</div>
    </article>
  );
}

function OrderList({ orders }: { orders: UserOrder[] }) {
  if (!orders.length) return <EmptyAccount text="Kamu belum memiliki pesanan." />;
  return <div className="order-list">{orders.map((order) => <article key={order.id} className="account-order"><div><span className={`table-status status-${order.status}`}>{order.status === "paid" ? "Berhasil" : order.status === "pending" ? "Menunggu pembayaran" : order.status === "expired" ? "Kedaluwarsa" : "Dibatalkan"}</span><h3>{order.title}</h3><p>{order.ticket_type} × {order.quantity} · {formatDate(order.created_at)}</p><small>Pesanan #{order.id}{order.payment_type ? ` · ${order.payment_type}` : ""}</small></div><div><strong>{formatRupiah(order.total_amount)}</strong>{order.status === "pending" && <Link href={`/payment/pending?order_id=${order.id}`}>Lihat status</Link>}</div></article>)}</div>;
}

function EmptyAccount({ text }: { text: string }) {
  return <div className="table-empty">{text} <Link href="/konser">Jelajahi konser →</Link></div>;
}
