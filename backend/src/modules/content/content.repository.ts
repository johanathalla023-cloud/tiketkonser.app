import { pool } from "../../db.js";
import type { z } from "zod";
import type { createBannerSchema, updateBannerSchema } from "./content.validation.js";

type NewBanner = z.infer<typeof createBannerSchema>;
type BannerPatch = z.infer<typeof updateBannerSchema>;

export async function listBanners() {
  const [banners] = await pool.execute(
    `SELECT id, title, subtitle, image_url, link_url, sort_order, is_active, updated_at
     FROM homepage_banners ORDER BY sort_order, id DESC`,
  );
  return banners;
}

export async function insertBanner(input: NewBanner, userId: number) {
  const [result] = await pool.execute(
    `INSERT INTO homepage_banners (title, subtitle, image_url, link_url, sort_order, is_active, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      input.title,
      input.subtitle ?? null,
      input.image_url,
      input.link_url ?? null,
      input.sort_order,
      input.is_active,
      userId,
    ],
  );
  return Number((result as { insertId: number }).insertId);
}

export async function updateBanner(id: number, patch: BannerPatch) {
  const columns = {
    title: "title",
    subtitle: "subtitle",
    image_url: "image_url",
    link_url: "link_url",
    sort_order: "sort_order",
    is_active: "is_active",
  } as const;
  const fields = Object.entries(patch).filter(([key]) => key in columns);
  const [result] = await pool.execute(
    `UPDATE homepage_banners SET ${fields.map(([key]) => `${columns[key as keyof typeof columns]} = ?`).join(", ")} WHERE id = ?`,
    [...fields.map(([, value]) => value), id],
  );
  return (result as { affectedRows: number }).affectedRows === 1;
}
