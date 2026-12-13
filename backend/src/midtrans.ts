import { createHash, timingSafeEqual } from "node:crypto";
import { pool } from "./db.js";

const apiBase = () =>
  process.env.MIDTRANS_IS_PRODUCTION === "true"
    ? "https://app.midtrans.com"
    : "https://app.sandbox.midtrans.com";

function authHeader() {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

export async function createSnapTransaction(order: {
  id: number;
  total_amount: number;
  customer: { name: string; email: string };
}): Promise<{ token: string; redirect_url: string }> {
  const [settings] = await pool.execute("SELECT is_enabled FROM payment_gateway_settings WHERE id = 1");
  if (!(settings as Array<{ is_enabled: number }>)[0]?.is_enabled) {
    throw new Error("Pembayaran online sedang dinonaktifkan. Hubungi pengelola.");
  }
  const response = await fetch(`${apiBase()}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Authorization: authHeader(),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: `KON-${order.id}`,
        gross_amount: order.total_amount,
      },
      customer_details: order.customer,
      expiry: { unit: "minute", duration: 15 },
      callbacks: {
        finish: `${process.env.WEB_URL ?? "http://localhost:3000"}/payment/pending?order_id=KON-${order.id}`,
      },
    }),
    signal: AbortSignal.timeout(12_000),
  });
  const data = (await response.json()) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };
  if (!response.ok || !data.token || !data.redirect_url) {
    throw new Error(data.error_messages?.join(", ") || "Midtrans gagal membuat sesi pembayaran.");
  }
  return { token: data.token, redirect_url: data.redirect_url };
}

export async function requestMidtransRefund(
  orderId: number,
  refundRequestId: number,
  amount: number,
  reason: string,
): Promise<string> {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_SERVER_KEY belum dikonfigurasi.");
  const host =
    process.env.MIDTRANS_IS_PRODUCTION === "true"
      ? "https://api.midtrans.com"
      : "https://api.sandbox.midtrans.com";
  const response = await fetch(`${host}/v2/KON-${orderId}/refund`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      refund_key: `KON-REFUND-${refundRequestId}`,
      amount,
      reason,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  const data = (await response.json()) as {
    refund_key?: string;
    refund_id?: string;
    status?: string;
    error_messages?: string[];
  };
  if (!response.ok || !data.refund_key) {
    throw new Error(data.error_messages?.join(", ") || "Gateway gagal menerima pengajuan refund.");
  }
  return data.refund_id ?? data.refund_key;
}

export function verifyNotification(body: {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
}) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey || !body.order_id || !body.status_code || !body.gross_amount || !body.signature_key)
    return false;
  const expected = createHash("sha512")
    .update(`${body.order_id}${body.status_code}${body.gross_amount}${serverKey}`)
    .digest("hex");
  if (body.signature_key.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(body.signature_key));
}
