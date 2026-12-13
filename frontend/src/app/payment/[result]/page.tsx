"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CircleCheck, CircleX, Clock3, Ticket } from "lucide-react";
import { api, formatRupiah, type UserOrder } from "@/lib/api";

const resultCopy = {
  success: {
    title: "Pembayaran berhasil",
    description: "Pembayaranmu sudah dikonfirmasi. E-ticket tersedia di halaman tiket.",
    icon: CircleCheck,
  },
  pending: {
    title: "Pembayaran menunggu",
    description: "Selesaikan pembayaran sesuai instruksi Midtrans. Status akan diperbarui otomatis.",
    icon: Clock3,
  },
  failed: {
    title: "Pembayaran belum berhasil",
    description: "Transaksi tidak berhasil. Periksa pesananmu atau coba pesan kembali.",
    icon: CircleX,
  },
  expired: {
    title: "Waktu pembayaran habis",
    description:
      "Batas waktu pembayaran sudah berakhir. Silakan buat pesanan baru bila tiket masih tersedia.",
    icon: Clock3,
  },
} as const;

export default function PaymentResultPage() {
  const params = useParams<{ result: string }>();
  const [orderId, setOrderId] = useState("");
  const [order, setOrder] = useState<UserOrder | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const result = params.result in resultCopy ? (params.result as keyof typeof resultCopy) : "pending";
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("order_id") ?? "";
    const numericId = id.replace(/^KON-/, "");
    setOrderId(numericId);
    if (!numericId || !/^\d+$/.test(numericId)) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let attempts = 0;
    const refresh = async () => {
      let status: UserOrder["status"] | undefined;
      try {
        const data = await api<{ order: UserOrder }>(`/orders/${numericId}`);
        status = data.order.status;
        if (!cancelled) setOrder(data.order);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Status pesanan tidak dapat dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (
        !cancelled &&
        attempts < 8 &&
        (result === "success" || result === "pending") &&
        status !== "paid" &&
        status !== "expired" &&
        status !== "cancelled"
      ) {
        attempts += 1;
        timer = setTimeout(refresh, 2500);
      }
    };
    void refresh();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [result]);

  const settledResult = order
    ? order.status === "paid"
      ? "success"
      : order.status === "expired"
        ? "expired"
        : order.status === "cancelled"
          ? "failed"
          : result === "failed"
            ? "failed"
            : "pending"
    : result;
  const settledCopy = resultCopy[settledResult];
  const SettledIcon = settledCopy.icon;
  return (
    <main className="payment-result-page">
      <section className="payment-result-card">
        <div className={`payment-result-icon result-${settledResult}`}>
          <SettledIcon size={34} />
        </div>
        <span className="eyebrow eyebrow-dark">STATUS TRANSAKSI</span>
        <h1>{settledCopy.title}</h1>
        <p>{settledCopy.description}</p>
        {loading && <p className="muted small">Memeriksa status terbaru...</p>}
        {order && (
          <div className="payment-order-summary">
            <span>
              Pesanan #{order.id} · {order.ticket_type} × {order.quantity}
            </span>
            <strong>{formatRupiah(order.total_amount)}</strong>
          </div>
        )}
        {error && <div className="notice notice-error">{error}</div>}
        <div className="payment-result-actions">
          {(settledResult === "success" || order?.status === "paid") && (
            <Link className="button button-dark" href="/akun?tab=tickets">
              <Ticket size={16} /> Buka e-ticket
            </Link>
          )}
          {order && order.status !== "paid" && (
            <Link className="button button-dark" href={`/konser/${order.slug}`}>
              Pesan tiket lagi
            </Link>
          )}
          <Link className="button button-outline" href="/akun?tab=orders">
            Riwayat pesanan
          </Link>
        </div>
        {!orderId && (
          <Link href="/akun?tab=orders" className="text-button">
            Lihat riwayat pesanan
          </Link>
        )}
      </section>
    </main>
  );
}
