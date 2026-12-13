"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api, formatDate, formatRupiah, type EventItem, type TicketType } from "@/lib/api";

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const [event, setEvent] = useState<EventItem | null>(null);
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>([]);
  const [ticketTypeId, setTicketTypeId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ event: EventItem; ticket_types: TicketType[] }>(`/events/${params.slug}`)
      .then((data) => {
        setEvent(data.event);
        setTicketTypes(data.ticket_types);
        setTicketTypeId(data.ticket_types[0]?.id ?? null);
      })
      .catch((err: Error) => setError(err.message));
  }, [params.slug]);
  async function buy() {
    if (!event || !ticketTypeId) return;
    setBusy(true);
    router.push(`/checkout?eventId=${event.id}&ticketTypeId=${ticketTypeId}&quantity=${quantity}`);
  }
  if (error && !event)
    return (
      <main className="page-wrap">
        <div className="notice notice-error">{error}</div>
        <Link href="/">Kembali ke konser</Link>
      </main>
    );
  if (!event)
    return (
      <main className="page-wrap">
        <div className="empty-state">Memuat detail konser...</div>
      </main>
    );
  return (
    <main className="page-wrap detail-page">
      <Link href="/#konser" className="back-link">
        ← Semua konser
      </Link>
      <div
        className={`detail-poster ${event.image_url ? "has-image" : "poster-violet"}`}
        style={
          event.image_url
            ? {
                backgroundImage: `linear-gradient(180deg,rgba(8,10,20,.04),rgba(8,10,20,.7)),url("${event.image_url}")`,
              }
            : undefined
        }
      >
        {!event.image_url && (
          <>
            <span className="eyebrow">LIVE MUSIC EXPERIENCE</span>
            <strong>{event.title}</strong>
            {event.artist_name && <span>{event.artist_name}</span>}
            <span>
              {event.city.toUpperCase()} · {new Date(event.starts_at).getFullYear()}
            </span>
          </>
        )}
      </div>
      <div className="detail-layout">
        <section className="detail-copy">
          <span className="eyebrow eyebrow-dark">{event.city.toUpperCase()} · LIVE</span>
          <h1>{event.title}</h1>
          {event.artist_name && <p className="detail-artist">oleh {event.artist_name}</p>}
          <span className="category-chip detail-category">{event.category}</span>
          <p className="detail-lead">{event.description}</p>
          <div className="detail-facts">
            <div>
              <span>TANGGAL & WAKTU</span>
              <strong>{formatDate(event.starts_at)}</strong>
            </div>
            <div>
              <span>LOKASI</span>
              <strong>
                {event.venue}, {event.city}
              </strong>
            </div>
            <div>
              <span>KAPASITAS TERSEDIA</span>
              <strong>{ticketTypes.reduce((sum, ticket) => sum + Number(ticket.available), 0)} tiket</strong>
            </div>
            <div>
              <span>INFORMASI VENUE</span>
              <strong>
                {event.venue}, {event.city}
              </strong>
            </div>
          </div>
        </section>
        <aside className="booking-card">
          <span className="eyebrow eyebrow-dark">AMANKAN TEMPATMU</span>
          <h2>
            {formatRupiah(ticketTypes.find((type) => type.id === ticketTypeId)?.price ?? event.price)}{" "}
            <small>/ tiket</small>
          </h2>
          <p>Pilih kategori dan jumlah tiket yang ingin kamu pesan.</p>
          <label>
            Kategori tiket
            <select
              value={ticketTypeId ?? ""}
              onChange={(e) => {
                setTicketTypeId(Number(e.target.value));
                setQuantity(1);
              }}
            >
              {ticketTypes.map((type) => (
                <option key={type.id} value={type.id} disabled={type.available < 1}>
                  {type.name} · {formatRupiah(type.price)} · {type.available} tersisa
                </option>
              ))}
            </select>
          </label>
          {ticketTypes.find((type) => type.id === ticketTypeId)?.description && (
            <p className="ticket-type-description">
              {ticketTypes.find((type) => type.id === ticketTypeId)?.description}
            </p>
          )}
          <label>
            Jumlah tiket
            <select value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
              {Array.from(
                {
                  length: Math.min(
                    6,
                    Number(ticketTypes.find((type) => type.id === ticketTypeId)?.available ?? 0),
                  ),
                },
                (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1} tiket
                  </option>
                ),
              )}
            </select>
          </label>
          <div className="booking-total">
            <span>Total pembayaran</span>
            <strong>
              {formatRupiah(
                (ticketTypes.find((type) => type.id === ticketTypeId)?.price ?? event.price) * quantity,
              )}
            </strong>
          </div>
          {error && <div className="notice notice-error">{error}</div>}
          <button
            className="button button-dark button-full"
            disabled={
              busy ||
              !ticketTypeId ||
              (ticketTypes.find((type) => type.id === ticketTypeId)?.available ?? 0) < 1
            }
            onClick={buy}
          >
            {busy
              ? "Menyiapkan checkout..."
              : (ticketTypes.find((type) => type.id === ticketTypeId)?.available ?? 0) < 1
                ? "Tiket habis"
                : "Pesan tiket →"}
          </button>
          <small className="secure-note">♢ Pembayaran aman melalui Midtrans</small>
        </aside>
      </div>
    </main>
  );
}
