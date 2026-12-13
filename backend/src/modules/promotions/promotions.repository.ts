import { pool } from "../../db.js";

export async function listPromotions(page: number, limit: number) {
  const offset = (page - 1) * limit;
  const [promos] = await pool.execute(
    `SELECT p.id, p.code, p.discount_type, p.discount_value, p.max_uses, p.starts_at, p.ends_at,
            p.is_active, p.created_at,
            (SELECT COUNT(*) FROM orders o WHERE o.promo_code = p.code AND o.status = 'paid') AS used
     FROM promo_codes p ORDER BY p.created_at DESC LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  const [countRows] = await pool.execute("SELECT COUNT(*) AS total FROM promo_codes");
  return { promos, total: Number((countRows as Array<{ total: number }>)[0].total) };
}

export async function insertPromotion(input: {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxUses: number | null;
  startsAt: string | null;
  endsAt: string | null;
  createdBy: number;
}) {
  const [result] = await pool.execute(
    `INSERT INTO promo_codes (code, discount_type, discount_value, max_uses, starts_at, ends_at, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.code,
      input.discountType,
      input.discountValue,
      input.maxUses,
      input.startsAt,
      input.endsAt,
      input.createdBy,
    ],
  );
  return Number((result as { insertId: number }).insertId);
}

export async function setPromotionActive(id: number, isActive: boolean) {
  const [result] = await pool.execute("UPDATE promo_codes SET is_active = ? WHERE id = ?", [isActive, id]);
  return (result as { affectedRows: number }).affectedRows === 1;
}
