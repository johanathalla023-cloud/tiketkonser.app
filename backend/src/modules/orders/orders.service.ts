import { AppError } from "../../core/http/errors.js";
import { pool } from "../../db.js";
import { createSnapSession } from "../payments/payments.service.js";
import * as orderRepository from "./orders.repository.js";
import type { z } from "zod";
import type { checkoutSchema } from "./orders.validation.js";

type CheckoutInput = z.infer<typeof checkoutSchema>;
type Promo = NonNullable<Awaited<ReturnType<typeof orderRepository.findPromo>>>;

function calculateTotals(unitPrice: number, quantity: number, promo?: Promo | null) {
  const subtotal = unitPrice * quantity;
  const serviceFee = Math.round(subtotal * 0.05);
  const discount = !promo
    ? 0
    : promo.discount_type === "percent"
      ? Math.min(subtotal, Math.floor((subtotal * promo.discount_value) / 100))
      : Math.min(subtotal, promo.discount_value);
  return { subtotal, service_fee: serviceFee, discount, total: subtotal + serviceFee - discount };
}

async function calculateQuote(executor: orderRepository.SqlExecutor, input: CheckoutInput, lock = false) {
  const event = await orderRepository.findTicketQuote(executor, input.event_id, input.ticket_type_id, lock);
  if (!event) throw new AppError("Konser atau kategori tiket tidak tersedia.", 400, "TICKET_UNAVAILABLE");
  if (Number(event.available) < input.quantity) {
    throw new AppError("Tiket kategori ini tidak mencukupi.", 409, "INSUFFICIENT_TICKETS");
  }

  let promo: Promo | null = null;
  if (input.promo_code) {
    promo = await orderRepository.findPromo(executor, input.promo_code, lock);
    if (!promo || !promo.is_active) {
      throw new AppError("Kode promo tidak valid atau sudah tidak aktif.", 400, "INVALID_PROMO");
    }
    const now = Date.now();
    if (promo.starts_at && new Date(promo.starts_at).getTime() > now) {
      throw new AppError("Kode promo belum berlaku.", 400, "PROMO_NOT_STARTED");
    }
    if (promo.ends_at && new Date(promo.ends_at).getTime() < now) {
      throw new AppError("Kode promo sudah kedaluwarsa.", 400, "PROMO_EXPIRED");
    }
    if (promo.discount_type === "percent" && promo.discount_value > 100) {
      throw new AppError("Konfigurasi diskon promo tidak valid.", 500, "INVALID_PROMO_CONFIGURATION");
    }
    if (
      promo.max_uses !== null &&
      (await orderRepository.countPromoUses(executor, promo.code)) >= promo.max_uses
    ) {
      throw new AppError("Kuota penggunaan kode promo sudah habis.", 400, "PROMO_LIMIT_REACHED");
    }
  }

  return { event, promo, ...calculateTotals(Number(event.unit_price), input.quantity, promo) };
}

export async function quote(input: CheckoutInput) {
  const result = await calculateQuote(pool, input);
  return {
    event: result.event,
    quantity: input.quantity,
    subtotal: result.subtotal,
    service_fee: result.service_fee,
    discount: result.discount,
    promo_code: result.promo?.code ?? null,
    total: result.total,
  };
}

export async function createOrder(user: { id: number; name: string; email: string }, input: CheckoutInput) {
  const reserved = await orderRepository.inTransaction(async (connection) => {
    const result = await calculateQuote(connection, input, true);
    const orderId = await orderRepository.insertPendingOrder(connection, {
      userId: user.id,
      eventId: result.event.event_id,
      ticketTypeId: result.event.ticket_type_id,
      quantity: input.quantity,
      unitPrice: Number(result.event.unit_price),
      serviceFee: result.service_fee,
      discount: result.discount,
      promoCode: result.promo?.code ?? null,
      total: result.total,
    });
    return { orderId, total: result.total };
  });

  try {
    const payment = await createSnapSession({
      id: reserved.orderId,
      total_amount: reserved.total,
      customer: { name: user.name, email: user.email },
    });
    await orderRepository.savePaymentToken(reserved.orderId, payment.token);
    return { order_id: reserved.orderId, token: payment.token, redirect_url: payment.redirect_url };
  } catch (error) {
    await orderRepository.cancelPendingOrder(reserved.orderId);
    throw error;
  }
}

export async function listOrders(userId: number, page: number, limit: number) {
  return orderRepository.listUserOrders(userId, page, limit);
}

export async function getOrder(orderId: number, userId: number) {
  const order = await orderRepository.findUserOrder(orderId, userId);
  if (!order) throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
  return { order };
}
