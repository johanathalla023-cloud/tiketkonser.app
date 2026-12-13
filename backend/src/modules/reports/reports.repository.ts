import { pool } from "../../db.js";

export async function getDashboardOverview(input: {
  userId: number;
  role: string;
  canFinance: boolean;
  canSales: boolean;
  canReadTickets: boolean;
}) {
  const scope =
    input.role === "super_admin"
      ? { sql: "1 = 1", values: [] as number[] }
      : input.role === "event_admin" || input.role === "ticketing_staff" || input.role === "gate_staff"
        ? {
            sql: "EXISTS (SELECT 1 FROM event_assignments ea WHERE ea.event_id = e.id AND ea.user_id = ? AND ea.role_code = ?)",
            values: [input.userId, input.role],
          }
        : { sql: "1 = 0", values: [] as number[] };
  const isSuperAdmin = input.role === "super_admin";
  const [stats] = await pool.execute(
    `SELECT COUNT(DISTINCT e.id) AS events,
            ${
              input.canSales || input.canReadTickets || isSuperAdmin
                ? "COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.quantity ELSE 0 END), 0)"
                : "0"
            } AS tickets_sold,
            ${
              isSuperAdmin
                ? "COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.total_amount ELSE 0 END), 0)"
                : "0"
            } AS revenue,
            ${
              isSuperAdmin ? "COUNT(DISTINCT CASE WHEN o.status = 'pending' THEN o.id END)" : "0"
            } AS pending_orders
     FROM events e LEFT JOIN orders o ON o.event_id = e.id
     WHERE ${scope.sql}`,
    scope.values,
  );
  const summaryStats = (stats as Array<Record<string, unknown>>)[0];
  if (input.canFinance && !isSuperAdmin) {
    const [financeRows] = await pool.execute(
      `SELECT COALESCE(SUM(CASE WHEN status = 'paid' THEN total_amount ELSE 0 END), 0) AS revenue,
              COUNT(CASE WHEN status = 'pending' THEN 1 END) AS pending_orders
       FROM orders`,
    );
    Object.assign(summaryStats, (financeRows as unknown[])[0]);
  }
  const [events] = await pool.execute(
    `SELECT e.id, e.title, e.slug, e.city, e.starts_at, e.status, e.price, e.capacity,
            COALESCE(SUM(CASE WHEN o.status = 'paid' THEN o.quantity ELSE 0 END), 0) AS sold
     FROM events e LEFT JOIN orders o ON o.event_id = e.id
     WHERE ${scope.sql}
     GROUP BY e.id ORDER BY e.starts_at DESC LIMIT 50`,
    scope.values,
  );
  const orders =
    input.canFinance || isSuperAdmin
      ? (
          await pool.execute(
            `SELECT o.id, o.quantity, o.total_amount, o.status, o.created_at,
                    u.name AS customer, e.title AS event
             FROM orders o JOIN users u ON u.id = o.user_id JOIN events e ON e.id = o.event_id
             ORDER BY o.created_at DESC LIMIT 25`,
          )
        )[0]
      : [];
  return { stats: summaryStats, events, orders };
}

export async function listTransactions(page: number, limit: number, status?: string) {
  const where = status ? "WHERE o.status = ?" : "";
  const values = status ? [status] : [];
  const [transactions] = await pool.execute(
    `SELECT o.id, o.quantity, o.unit_price, o.service_fee_amount, o.discount_amount, o.total_amount,
            o.status, o.payment_type, o.transaction_id, o.created_at, o.paid_at,
            u.name AS customer, u.email, e.title AS event, e.starts_at
     FROM orders o JOIN users u ON u.id = o.user_id JOIN events e ON e.id = o.event_id
     ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
    [...values, limit, (page - 1) * limit],
  );
  const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM orders o ${where}`, values);
  return { transactions, total: Number((countRows as Array<{ total: number }>)[0].total) };
}

export async function exportTransactions() {
  const [rows] = await pool.execute(
    `SELECT o.id, o.created_at, u.name AS customer, u.email, e.title AS event,
            o.quantity, o.unit_price, o.service_fee_amount, o.discount_amount, o.total_amount,
            o.status, o.payment_type, o.transaction_id
     FROM orders o JOIN users u ON u.id = o.user_id JOIN events e ON e.id = o.event_id
     ORDER BY o.created_at DESC LIMIT 10000`,
  );
  return rows as Array<Record<string, unknown>>;
}

export async function findOrdersBySearch(search: string) {
  const idSearch = /^\d+$/.test(search);
  const [orders] = await pool.execute(
    `SELECT o.id, o.quantity, o.total_amount, o.status, o.created_at, o.payment_type,
            u.name AS customer, u.email, e.title AS event
     FROM orders o JOIN users u ON u.id = o.user_id JOIN events e ON e.id = o.event_id
     WHERE ${idSearch ? "o.id = ?" : "u.email = ?"}
     ORDER BY o.created_at DESC LIMIT 50`,
    [idSearch ? Number(search) : search.toLowerCase()],
  );
  return orders;
}

export async function findTransactionDetails(id: number) {
  const [rows] = await pool.execute(
    `SELECT o.*, u.name AS customer, u.email, e.title AS event, e.slug,
            e.starts_at, e.venue, e.city, tt.name AS ticket_type
     FROM orders o JOIN users u ON u.id = o.user_id JOIN events e ON e.id = o.event_id
     JOIN ticket_types tt ON tt.id = o.ticket_type_id WHERE o.id = ? LIMIT 1`,
    [id],
  );
  const order = (rows as unknown[])[0];
  if (!order) return null;
  const [reconciliations] = await pool.execute(
    `SELECT fr.id, fr.result, fr.note, fr.created_at, u.name AS reviewed_by
     FROM finance_reconciliations fr JOIN users u ON u.id = fr.user_id
     WHERE fr.order_id = ? ORDER BY fr.created_at DESC`,
    [id],
  );
  return { order, reconciliations };
}
