"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Mail, TicketCheck, UserRound } from "lucide-react";
import { api, type User } from "@/lib/api";

const topics = [
  {
    icon: TicketCheck,
    title: "Mengakses e-ticket",
    body: "E-ticket berisi QR code tersedia di menu Akun → Tiket saya setelah pembayaran dikonfirmasi Midtrans.",
  },
  {
    icon: CreditCard,
    title: "Status pembayaran",
    body: "Status pesanan dan pembayaran dapat diperiksa melalui riwayat pesanan.",
  },
  {
    icon: UserRound,
    title: "Akses akun",
    body: "Profil dan password dapat diubah dari dashboard akun. Pemulihan password melalui email belum diaktifkan.",
  },
];

type SupportTicket = {
  id: number;
  subject: string;
  status: string;
  created_at: string;
  order_id: number | null;
};
type SupportMessage = { id: number; message: string; created_at: string; sender: string };

export default function HelpPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [orderId, setOrderId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<number | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [reply, setReply] = useState("");

  async function loadTickets() {
    const data = await api<{ tickets: SupportTicket[] }>("/support/mine");
    setTickets(data.tickets);
  }

  useEffect(() => {
    api<{ user: User }>("/auth/me")
      .then(async ({ user: currentUser }) => {
        setUser(currentUser);
        const data = await api<{ tickets: SupportTicket[] }>("/support/mine");
        setTickets(data.tickets);
      })
      .catch((err: Error) => {
        setUser(null);
        if (!err.message.includes("Silakan masuk")) setError(err.message);
      });
  }, []);

  async function openConversation(ticketId: number) {
    try {
      const data = await api<{ messages: SupportMessage[] }>(`/support/mine/${ticketId}`);
      setSelectedTicketId(ticketId);
      setMessages(data.messages);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Percakapan tidak dapat dimuat.");
    }
  }

  async function sendReply(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedTicketId) return;
    try {
      await api(`/support/mine/${selectedTicketId}/messages`, {
        method: "POST",
        body: JSON.stringify({ message: reply }),
      });
      setReply("");
      await openConversation(selectedTicketId);
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Balasan tidak dapat dikirim.");
    }
  }

  async function submitTicket(event: React.FormEvent) {
    event.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent("/bantuan")}`);
      return;
    }
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await api("/support/mine", {
        method: "POST",
        body: JSON.stringify({
          subject,
          message,
          order_id: orderId ? Number(orderId) : null,
        }),
      });
      setSubject("");
      setMessage("");
      setOrderId("");
      setNotice("Pesanmu sudah dikirim ke Customer Service.");
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Support ticket tidak dapat dikirim.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="help-page">
      <section className="help-hero">
        <span className="eyebrow">KAMI SIAP MEMBANTU</span>
        <h1>
          Pusat bantuan<span className="brand-dot">.</span>
        </h1>
        <p>Jawaban cepat dan bantuan langsung untuk tiket, pembayaran, dan akun.</p>
      </section>
      <section className="help-topics">
        {topics.map(({ icon: Icon, title, body }) => (
          <article key={title}>
            <span>
              <Icon size={20} />
            </span>
            <h2>{title}</h2>
            <p>{body}</p>
          </article>
        ))}
      </section>
      <section className="help-contact">
        <div>
          <h2>Hubungi Customer Service</h2>
          <p>Kirim pertanyaan dan pantau status penanganannya di sini.</p>
        </div>
        {!user && (
          <Link className="button button-outline" href={`/login?next=${encodeURIComponent("/bantuan")}`}>
            Masuk untuk menghubungi
          </Link>
        )}
      </section>
      {error && <div className="notice notice-error">{error}</div>}
      {notice && <div className="notice notice-success">{notice}</div>}
      {user?.role === "customer" && (
        <div className="support-layout">
          <form className="form-stack support-form" onSubmit={submitTicket}>
            <label>
              Topik bantuan
              <input
                required
                minLength={5}
                maxLength={180}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="Contoh: Status pembayaran pesanan"
              />
            </label>
            <label>
              ID pesanan (opsional)
              <input
                type="number"
                min="1"
                value={orderId}
                onChange={(event) => setOrderId(event.target.value)}
                placeholder="Masukkan nomor pesanan"
              />
            </label>
            <label>
              Pesan
              <textarea
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Ceritakan kendala yang kamu alami..."
              />
            </label>
            <button className="button button-dark" disabled={busy}>
              {busy ? (
                "Mengirim..."
              ) : (
                <>
                  <Mail size={16} /> Kirim ke Customer Service
                </>
              )}
            </button>
          </form>
          <section className="support-history">
            <h2>Laporan bantuanmu</h2>
            {tickets.length ? (
              tickets.map((ticket) => (
                <article key={ticket.id}>
                  <div>
                    <strong>{ticket.subject}</strong>
                    <small>
                      #{ticket.id}
                      {ticket.order_id ? ` · Pesanan #${ticket.order_id}` : ""}
                    </small>
                  </div>
                  <div>
                    <span className={`table-status status-${ticket.status}`}>
                      {ticket.status.replace("_", " ")}
                    </span>
                    <button className="text-button" onClick={() => void openConversation(ticket.id)}>
                      Buka percakapan
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <p className="muted small">Belum ada laporan bantuan.</p>
            )}
            {selectedTicketId && (
              <div className="support-conversation">
                <h3>Percakapan #{selectedTicketId}</h3>
                {messages.map((item) => (
                  <article key={item.id}>
                    <strong>{item.sender}</strong>
                    <p>{item.message}</p>
                    <small>{new Date(item.created_at).toLocaleString("id-ID")}</small>
                  </article>
                ))}
                {tickets.find((ticket) => ticket.id === selectedTicketId)?.status !== "closed" &&
                  tickets.find((ticket) => ticket.id === selectedTicketId)?.status !== "resolved" && (
                    <form className="inline-form" onSubmit={sendReply}>
                      <input
                        required
                        minLength={2}
                        value={reply}
                        onChange={(event) => setReply(event.target.value)}
                        placeholder="Balas Customer Service..."
                      />
                      <button className="button button-dark button-small">Kirim</button>
                    </form>
                  )}
              </div>
            )}
          </section>
        </div>
      )}
      <Link href="/" className="back-link">
        ← Kembali ke beranda
      </Link>
    </main>
  );
}
