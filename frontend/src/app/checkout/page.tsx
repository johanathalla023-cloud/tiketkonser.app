"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, LockKeyhole, TicketPercent } from "lucide-react";
import { api, formatDate, formatRupiah, type User } from "@/lib/api";

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        callbacks: {
          onSuccess: () => void;
          onPending: () => void;
          onError: () => void;
          onClose: () => void;
        },
      ) => void;
    };
  }
}

type Quote = {
  event: {
    event_id: number;
    title: string;
    slug: string;
    venue: string;
    city: string;
    starts_at: string;
    image_url: string | null;
    ticket_type: string;
    unit_price: number;
  };
  quantity: number;
  subtotal: number;
  service_fee: number;
  discount: number;
  promo_code: string | null;
  total: number;
};

export default function CheckoutPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [eventId, setEventId] = useState(0);
  const [ticketTypeId, setTicketTypeId] = useState(0);
  const [promo, setPromo] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [promoNotice, setPromoNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const selectedEvent = Number(params.get("eventId"));
    const selectedType = Number(params.get("ticketTypeId"));
    const selectedQuantity = Number(params.get("quantity") || 1);
    if (
      !selectedEvent ||
      !selectedType ||
      !Number.isInteger(selectedQuantity) ||
      selectedQuantity < 1 ||
      selectedQuantity > 6
    ) {
      setError("Pilihan tiket tidak valid. Kembali ke detail konser untuk memilih tiket.");
      setLoading(false);
      return;
    }
    setEventId(selectedEvent);
    setTicketTypeId(selectedType);
    setQuantity(selectedQuantity);
    api<{ user: User }>("/auth/me")
      .then((data) => setUser(data.user))
      .catch(() =>
        router.replace(
          `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
        ),
      )
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    if (!eventId || !ticketTypeId) return;
    api<Quote>("/orders/quote", {
      method: "POST",
      body: JSON.stringify({
        event_id: eventId,
        ticket_type_id: ticketTypeId,
        quantity,
        promo_code: appliedPromo || undefined,
      }),
    })
      .then((data) => {
        setQuote(data);
        setError("");
      })
      .catch((err: Error) => {
        setQuote(null);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [eventId, ticketTypeId, quantity, appliedPromo]);

  async function applyPromo() {
    setAppliedPromo(promo.trim().toUpperCase());
    setPromoNotice("");
  }

  async function pay() {
    if (!quote) return;
    setBusy(true);
    setError("");
    try {
      const payment = await api<{ order_id: number; token: string; redirect_url: string }>("/orders", {
        method: "POST",
        body: JSON.stringify({
          event_id: eventId,
          ticket_type_id: ticketTypeId,
          quantity,
          promo_code: appliedPromo || undefined,
        }),
      });
      if (!window.snap) {
        window.location.assign(payment.redirect_url);
        return;
      }
      const resultUrl = (result: string) => `/payment/${result}?order_id=KON-${payment.order_id}`;
      window.snap.pay(payment.token, {
        onSuccess: () => window.location.assign(resultUrl("success")),
        onPending: () => window.location.assign(resultUrl("pending")),
        onError: () => window.location.assign(resultUrl("failed")),
        onClose: () => window.location.assign(resultUrl("pending")),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pembayaran tidak dapat dimulai.");
      setBusy(false);
    }
  }

  if (loading)
    return (
      <main className="page-wrap">
        <div className="empty-state">Menyiapkan checkout...</div>
      </main>
    );
  if (!user)
    return (
      <main className="page-wrap">
        <div className="notice notice-error">{error || "Silakan masuk untuk checkout."}</div>
      </main>
    );

  return (
    <main className="checkout-page">
      {process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY && (
        <Script
          src={`https://app${process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true" ? "" : ".sandbox"}.midtrans.com/snap/snap.js`}
          data-client-key={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY}
          strategy="afterInteractive"
        />
      )}
      <div className="checkout-header">
        <Link href={quote ? `/konser/${quote.event.slug}` : "/konser"}>
          <ArrowLeft size={16} /> Kembali ke konser
        </Link>
        <span>
          <LockKeyhole size={14} /> Checkout aman
        </span>
      </div>
      <div className="checkout-heading">
        <span className="eyebrow eyebrow-dark">SATU LANGKAH LAGI</span>
        <h1>Review pesananmu.</h1>
        <p>Pastikan detail tiket sudah benar sebelum melanjutkan pembayaran.</p>
      </div>
      <div className="checkout-layout">
        <section className="checkout-main">
          {quote && (
            <article className="checkout-event">
              <div
                className="checkout-event-art"
                style={
                  quote.event.image_url
                    ? {
                        backgroundImage: `linear-gradient(180deg,transparent,rgba(0,0,0,.4)),url("${quote.event.image_url}")`,
                      }
                    : undefined
                }
              >
                <span>{quote.event.city}</span>
              </div>
              <div className="checkout-event-copy">
                <span className="eyebrow eyebrow-dark">{quote.event.city.toUpperCase()} · LIVE</span>
                <h2>{quote.event.title}</h2>
                <p>
                  {quote.event.ticket_type} · {formatDate(quote.event.starts_at)}
                </p>
                <p>
                  {quote.event.venue}, {quote.event.city}
                </p>
              </div>
            </article>
          )}
          <section className="checkout-panel">
            <div className="panel-heading">
              <div>
                <h2>Detail tiket</h2>
                <p>
                  Pemesanan untuk {user.name} · {user.email}
                </p>
              </div>
            </div>
            <label>
              Jumlah tiket
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((value) => (
                  <option key={value} value={value}>
                    {value} tiket
                  </option>
                ))}
              </select>
            </label>
            <div className="checkout-line">
              <span>Harga satuan</span>
              <span>{formatRupiah(quote?.event.unit_price ?? 0)}</span>
            </div>
            <div className="checkout-line">
              <span>Subtotal tiket × {quantity}</span>
              <span>{formatRupiah(quote?.subtotal ?? 0)}</span>
            </div>
          </section>
          <section className="checkout-panel promo-panel">
            <label>
              <span>
                <TicketPercent size={17} /> Kode promo
              </span>
              <div className="promo-input">
                <input
                  value={promo}
                  onChange={(event) => setPromo(event.target.value.toUpperCase())}
                  placeholder="Masukkan kode promo"
                />
                <button className="button button-outline button-small" onClick={applyPromo}>
                  Gunakan
                </button>
              </div>
            </label>
            {promoNotice && <p className="promo-feedback">{promoNotice}</p>}
            {quote?.promo_code && <p className="promo-feedback">Kode {quote.promo_code} diterapkan.</p>}
          </section>
          {error && <div className="notice notice-error">{error}</div>}
        </section>
        <aside className="checkout-summary">
          <span className="eyebrow eyebrow-dark">RINGKASAN PEMBAYARAN</span>
          <div className="checkout-line">
            <span>Subtotal</span>
            <span>{formatRupiah(quote?.subtotal ?? 0)}</span>
          </div>
          <div className="checkout-line">
            <span>Biaya layanan (5%)</span>
            <span>{formatRupiah(quote?.service_fee ?? 0)}</span>
          </div>
          <div className="checkout-line discount-line">
            <span>Diskon</span>
            <span>− {formatRupiah(quote?.discount ?? 0)}</span>
          </div>
          <div className="checkout-grand-total">
            <span>Total pembayaran</span>
            <strong>{formatRupiah(quote?.total ?? 0)}</strong>
          </div>
          <button className="button button-dark button-full" disabled={busy || !quote} onClick={pay}>
            {busy ? (
              "Menyiapkan pembayaran..."
            ) : (
              <>
                Lanjut ke pembayaran <ArrowRight size={16} />
              </>
            )}
          </button>
          <p className="payment-security">
            <LockKeyhole size={13} /> Pembayaran diproses aman oleh Midtrans Snap.
          </p>
        </aside>
      </div>
    </main>
  );
}
