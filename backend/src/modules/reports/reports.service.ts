import { AppError } from "../../core/http/errors.js";
import * as reportRepository from "./reports.repository.js";

export async function overview(user: { id: number; role: string; permissions?: string[] }) {
  return reportRepository.getDashboardOverview({
    userId: user.id,
    role: user.role,
    canFinance: user.permissions?.includes("finance:read") ?? false,
    canSales: user.permissions?.includes("sales:read") ?? false,
    canReadTickets: user.permissions?.includes("tickets:read") ?? false,
  });
}

export async function transactions(page: number, limit: number, status?: string) {
  const result = await reportRepository.listTransactions(page, limit, status);
  return {
    transactions: result.transactions,
    pagination: { page, limit, total: result.total, pages: Math.ceil(result.total / limit) },
  };
}

const csvCell = (value: unknown) => {
  const text = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function transactionCsv() {
  const columns = [
    "id",
    "created_at",
    "customer",
    "email",
    "event",
    "quantity",
    "unit_price",
    "service_fee_amount",
    "discount_amount",
    "total_amount",
    "status",
    "payment_type",
    "transaction_id",
  ] as const;
  const rows = await reportRepository.exportTransactions();
  const records = rows.map((row) => columns.map((column) => csvCell(row[column])).join(","));
  return [columns.join(","), ...records].join("\r\n");
}

export async function searchOrders(search: string) {
  return { orders: await reportRepository.findOrdersBySearch(search) };
}

export async function transactionDetails(id: number) {
  const result = await reportRepository.findTransactionDetails(id);
  if (!result) throw new AppError("Pesanan tidak ditemukan.", 404, "ORDER_NOT_FOUND");
  return result;
}
