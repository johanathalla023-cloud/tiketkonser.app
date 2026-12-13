import { Router } from "express";
import { z } from "zod";
import { pool } from "../../db.js";
import { requireAuth, requirePermissions } from "../../auth.js";

export const eventRouter = Router();
const toMysqlDatetime = (value: string) => new Date(value).toISOString().slice(0, 19).replace("T", " ");
const httpUrl = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value));
const eventInput = z.object({
  title: z.string().trim().min(3).max(180),
  artist_name: z.string().trim().max(180).optional(),
  category: z.string().trim().min(2).max(80).default("Lainnya"),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(190)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().trim().min(20),
  venue: z.string().trim().min(3).max(180),
  city: z.string().trim().min(2).max(100),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  price: z.number().int().positive().max(700_000_000),
  capacity: z.number().int().positive(),
  image_url: httpUrl.optional().or(z.literal("")),
  is_featured: z.boolean().default(false),
  organization_id: z.number().int().positive().optional(),
  status: z.enum(["draft", "pending_review", "published", "cancelled"]).default("draft"),
  ticket_types: z
    .array(
      z.object({
        id: z.number().int().positive().optional(),
        name: z.string().trim().min(2).max(100),
        description: z.string().trim().max(255).optional(),
        price: z.number().int().positive().max(700_000_000),
        capacity: z.number().int().positive(),
      }),
    )
    .min(1)
    .max(10)
    .optional(),
});

const eventSummary = `SELECT e.id, e.title, e.artist_name, e.category, e.slug, e.description, e.venue, e.city,
  e.starts_at, e.ends_at, e.image_url, e.is_featured, e.status, e.capacity AS event_capacity,
  (SELECT MIN(tt.price) FROM ticket_types tt WHERE tt.event_id = e.id AND tt.is_active = 1) AS price,
  (SELECT COALESCE(SUM(tt.capacity), 0) FROM ticket_types tt WHERE tt.event_id = e.id AND tt.is_active = 1) AS capacity,
  (SELECT COALESCE(SUM(tt.capacity - COALESCE((
    SELECT SUM(o.quantity) FROM orders o
    WHERE o.ticket_type_id = tt.id
      AND (o.status = 'paid' OR (o.status = 'pending' AND o.expires_at > UTC_TIMESTAMP()))
  ), 0)), 0) FROM ticket_types tt WHERE tt.event_id = e.id AND tt.is_active = 1) AS available,
  (SELECT COALESCE(SUM(o.quantity), 0) FROM orders o WHERE o.event_id = e.id AND o.status = 'paid') AS tickets_sold
  FROM events e`;

const publicFilters = "e.status = 'published' AND e.starts_at >= UTC_TIMESTAMP()";

eventRouter.get("/", async (req, res, next) => {
  try {
    const search = String(req.query.search ?? "").trim();
    const city = String(req.query.city ?? "").trim();
    const category = String(req.query.category ?? "").trim();
    const dateFrom = String(req.query.dateFrom ?? "").trim();
    const dateTo = String(req.query.dateTo ?? "").trim();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
    const sort = String(req.query.sort ?? "date");
    const sortSql: Record<string, string> = {
      date: "e.starts_at ASC",
      price_asc: "price ASC, e.starts_at ASC",
      price_desc: "price DESC, e.starts_at ASC",
      popular: "tickets_sold DESC, e.starts_at ASC",
    };
    if (!sortSql[sort]) return res.status(400).json({ error: "Urutan acara tidak valid." });
    if (
      (dateFrom && !/^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) ||
      (dateTo && !/^\d{4}-\d{2}-\d{2}$/.test(dateTo))
    ) {
      return res.status(400).json({ error: "Format tanggal harus YYYY-MM-DD." });
    }

    const conditions = [publicFilters];
    const values: Array<string | number> = [];
    if (search) {
      conditions.push("(e.title LIKE ? OR e.artist_name LIKE ? OR e.city LIKE ?)");
      values.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (city) {
      conditions.push("e.city = ?");
      values.push(city);
    }
    if (category) {
      conditions.push("e.category = ?");
      values.push(category);
    }
    if (dateFrom) {
      conditions.push("e.starts_at >= ?");
      values.push(`${dateFrom} 00:00:00`);
    }
    if (dateTo) {
      conditions.push("e.starts_at < DATE_ADD(?, INTERVAL 1 DAY)");
      values.push(`${dateTo} 00:00:00`);
    }

    const where = conditions.join(" AND ");
    const [countRows] = await pool.execute(`SELECT COUNT(*) AS total FROM events e WHERE ${where}`, values);
    const total = Number((countRows as Array<{ total: number }>)[0].total);
    const [rows] = await pool.execute(
      `${eventSummary} WHERE ${where} ORDER BY ${sortSql[sort]} LIMIT ? OFFSET ?`,
      [...values, limit, (page - 1) * limit],
    );
    res.json({ events: rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});

eventRouter.get("/home", async (_req, res, next) => {
  try {
    const [featured] = await pool.execute(
      `${eventSummary} WHERE ${publicFilters} AND e.is_featured = 1 ORDER BY e.starts_at ASC LIMIT 4`,
    );
    const [upcoming] = await pool.execute(
      `${eventSummary} WHERE ${publicFilters} ORDER BY e.starts_at ASC LIMIT 8`,
    );
    const [popular] = await pool.execute(
      `${eventSummary} WHERE ${publicFilters} ORDER BY tickets_sold DESC, e.starts_at ASC LIMIT 4`,
    );
    const [categoryRows] = await pool.execute(
      `SELECT category, COUNT(*) AS event_count FROM events
       WHERE status = 'published' AND starts_at >= UTC_TIMESTAMP()
       GROUP BY category ORDER BY event_count DESC, category ASC`,
    );
    const [banners] = await pool.execute(
      "SELECT id, title, subtitle, image_url, link_url FROM homepage_banners WHERE is_active = 1 ORDER BY sort_order, id DESC LIMIT 6",
    );
    res.json({ featured, upcoming, popular, categories: categoryRows, banners });
  } catch (error) {
    next(error);
  }
});

eventRouter.get("/categories", async (_req, res, next) => {
  try {
    const [categories] = await pool.execute(
      "SELECT DISTINCT category FROM events WHERE status = 'published' AND starts_at >= UTC_TIMESTAMP() ORDER BY category",
    );
    res.json({ categories: (categories as Array<{ category: string }>).map((row) => row.category) });
  } catch (error) {
    next(error);
  }
});

eventRouter.get("/manage/:id", requireAuth, requirePermissions("events:read"), async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "ID konser tidak valid." });
  const assignmentScope =
    req.user!.role === "super_admin"
      ? "1 = 1"
      : "EXISTS (SELECT 1 FROM event_assignments ea WHERE ea.event_id = e.id AND ea.user_id = ? AND ea.role_code = ?)";
  const values =
    req.user!.role === "super_admin" ? [req.params.id] : [req.params.id, req.user!.id, req.user!.role];
  try {
    const [rows] = await pool.execute(
      `${eventSummary} WHERE e.id = ? AND ${assignmentScope} LIMIT 1`,
      values,
    );
    const event = (rows as Array<Record<string, unknown>>)[0];
    if (!event)
      return res.status(404).json({ error: "Konser tidak ditemukan atau tidak ditugaskan kepada Anda." });
    const [ticketTypes] = await pool.execute(
      `SELECT id, name, description, price, capacity, is_active FROM ticket_types
       WHERE event_id = ? ORDER BY id`,
      [req.params.id],
    );
    res.json({ event, ticket_types: ticketTypes });
  } catch (error) {
    next(error);
  }
});

eventRouter.get("/:slug", async (req, res, next) => {
  try {
    const [rows] = await pool.execute(`${eventSummary} WHERE e.slug = ? AND e.status = 'published' LIMIT 1`, [
      req.params.slug,
    ]);
    const event = (rows as Array<{ id: number; [key: string]: unknown }>)[0];
    if (!event) return res.status(404).json({ error: "Konser tidak ditemukan." });
    const [ticketTypes] = await pool.execute(
      `SELECT tt.id, tt.name, tt.description, tt.price, tt.capacity,
        tt.capacity - COALESCE(SUM(CASE
          WHEN o.status = 'paid' OR (o.status = 'pending' AND o.expires_at > UTC_TIMESTAMP())
          THEN o.quantity ELSE 0 END), 0) AS available
       FROM ticket_types tt LEFT JOIN orders o ON o.ticket_type_id = tt.id
       WHERE tt.event_id = ? AND tt.is_active = 1 GROUP BY tt.id ORDER BY tt.price ASC`,
      [event.id],
    );
    res.json({ event, ticket_types: ticketTypes });
  } catch (error) {
    next(error);
  }
});

eventRouter.post("/", requireAuth, requirePermissions("events:manage"), async (req, res, next) => {
  const parsed = eventInput.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? "Data konser tidak valid." });
  if (req.user!.role !== "super_admin" && parsed.data.is_featured) {
    return res.status(403).json({ error: "Hanya Super Admin yang dapat menampilkan konser pilihan." });
  }
  if (
    parsed.data.status === "published" &&
    (req.user!.role !== "super_admin" || !req.user!.permissions?.includes("events:publish"))
  ) {
    return res.status(403).json({ error: "Konser harus disetujui Super Admin sebelum dipublikasikan." });
  }
  if (new Date(parsed.data.ends_at) <= new Date(parsed.data.starts_at)) {
    return res.status(400).json({ error: "Waktu selesai harus setelah waktu mulai." });
  }
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        `INSERT INTO events
       (organizer_id, organization_id, title, artist_name, category, slug, description, venue, city, starts_at, ends_at, price, capacity, image_url, is_featured, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user!.id,
          req.user!.role === "super_admin"
            ? (parsed.data.organization_id ?? null)
            : req.user!.organization_id,
          parsed.data.title,
          parsed.data.artist_name ?? null,
          parsed.data.category,
          parsed.data.slug,
          parsed.data.description,
          parsed.data.venue,
          parsed.data.city,
          toMysqlDatetime(parsed.data.starts_at),
          toMysqlDatetime(parsed.data.ends_at),
          parsed.data.price,
          parsed.data.capacity,
          parsed.data.image_url || null,
          parsed.data.is_featured ? 1 : 0,
          parsed.data.status,
        ],
      );
      const eventId = Number((result as { insertId: number }).insertId);
      const ticketTypes = parsed.data.ticket_types ?? [
        {
          name: "Regular",
          description: "Tiket masuk konser",
          price: parsed.data.price,
          capacity: parsed.data.capacity,
        },
      ];
      if (ticketTypes.reduce((sum, type) => sum + type.capacity, 0) > parsed.data.capacity) {
        await connection.rollback();
        return res
          .status(400)
          .json({ error: "Total kuota kategori tiket tidak boleh melebihi kapasitas acara." });
      }
      for (const type of ticketTypes) {
        await connection.execute(
          "INSERT INTO ticket_types (event_id, name, description, price, capacity) VALUES (?, ?, ?, ?, ?)",
          [eventId, type.name, type.description ?? null, type.price, type.capacity],
        );
      }
      if (req.user!.role === "event_admin") {
        await connection.execute(
          "INSERT INTO event_assignments (event_id, user_id, role_code, assigned_by) VALUES (?, ?, 'event_admin', ?)",
          [eventId, req.user!.id, req.user!.id],
        );
      }
      await connection.execute(
        "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES (?, 'event.created', 'event', ?, ?)",
        [req.user!.id, eventId, JSON.stringify({ status: parsed.data.status })],
      );
      await connection.commit();
      res.status(201).json({ id: eventId });
    } finally {
      connection.release();
    }
  } catch (error) {
    next(error);
  }
});

eventRouter.patch("/:id", requireAuth, requirePermissions("events:manage"), async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: "ID konser tidak valid." });
  const parsed = eventInput.omit({ organization_id: true }).partial().safeParse(req.body);
  if (!parsed.success || !Object.keys(parsed.data ?? {}).length)
    return res.status(400).json({ error: "Data perubahan tidak valid." });
  if (req.user!.role !== "super_admin" && parsed.data.is_featured) {
    return res.status(403).json({ error: "Hanya Super Admin yang dapat mengubah konser pilihan." });
  }
  if (
    parsed.data.status === "published" &&
    (req.user!.role !== "super_admin" || !req.user!.permissions?.includes("events:publish"))
  ) {
    return res.status(403).json({ error: "Konser harus disetujui Super Admin sebelum dipublikasikan." });
  }
  try {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.execute(
        `SELECT e.capacity, e.starts_at, e.ends_at,
              EXISTS (SELECT 1 FROM event_assignments ea
                      WHERE ea.event_id = e.id AND ea.user_id = ? AND ea.role_code = ?) AS assigned
       FROM events e WHERE e.id = ? FOR UPDATE`,
        [req.user!.id, req.user!.role, req.params.id],
      );
      const event = (
        rows as Array<{ capacity: number; starts_at: Date; ends_at: Date; assigned: number }>
      )[0];
      if (!event) {
        await connection.rollback();
        return res.status(404).json({ error: "Konser tidak ditemukan." });
      }
      if (req.user!.role !== "super_admin" && !event.assigned) {
        await connection.rollback();
        return res.status(403).json({ error: "Konser ini tidak ditugaskan kepada Anda." });
      }

      const startsAt = parsed.data.starts_at ? new Date(parsed.data.starts_at) : new Date(event.starts_at);
      const endsAt = parsed.data.ends_at ? new Date(parsed.data.ends_at) : new Date(event.ends_at);
      if (endsAt <= startsAt) {
        await connection.rollback();
        return res.status(400).json({ error: "Waktu selesai harus setelah waktu mulai." });
      }
      const capacity = parsed.data.capacity ?? event.capacity;
      const [committedRows] = await connection.execute(
        `SELECT COALESCE(SUM(CASE
         WHEN o.status = 'paid' OR (o.status = 'pending' AND o.expires_at > UTC_TIMESTAMP())
         THEN o.quantity ELSE 0 END), 0) AS committed
       FROM orders o WHERE o.event_id = ?`,
        [req.params.id],
      );
      if (Number((committedRows as Array<{ committed: number }>)[0].committed) > capacity) {
        await connection.rollback();
        return res
          .status(409)
          .json({ error: "Kapasitas tidak boleh lebih kecil dari tiket terjual atau reservasi aktif." });
      }
      const columns: Record<string, string> = {
        title: "title",
        artist_name: "artist_name",
        category: "category",
        slug: "slug",
        description: "description",
        venue: "venue",
        city: "city",
        starts_at: "starts_at",
        ends_at: "ends_at",
        price: "price",
        capacity: "capacity",
        image_url: "image_url",
        is_featured: "is_featured",
        status: "status",
      };
      const fields = Object.entries(parsed.data).filter(([key]) => columns[key]);
      if (fields.length) {
        await connection.execute(
          `UPDATE events SET ${fields.map(([key]) => `${columns[key]} = ?`).join(", ")} WHERE id = ?`,
          [
            ...fields.map(([key, value]) =>
              (key === "starts_at" || key === "ends_at") && typeof value === "string"
                ? toMysqlDatetime(value)
                : value,
            ),
            req.params.id,
          ],
        );
      }

      if (parsed.data.ticket_types) {
        const ticketTypes = parsed.data.ticket_types;
        const names = ticketTypes.map((type) => type.name.toLocaleLowerCase());
        if (new Set(names).size !== names.length) {
          await connection.rollback();
          return res.status(400).json({ error: "Nama kategori tiket tidak boleh duplikat." });
        }
        if (ticketTypes.reduce((sum, type) => sum + type.capacity, 0) > capacity) {
          await connection.rollback();
          return res
            .status(400)
            .json({ error: "Total kuota kategori tiket tidak boleh melebihi kapasitas acara." });
        }
        const [existingRows] = await connection.execute(
          `SELECT tt.id,
                (SELECT COALESCE(SUM(CASE
                  WHEN o.status = 'paid' OR (o.status = 'pending' AND o.expires_at > UTC_TIMESTAMP())
                  THEN o.quantity ELSE 0 END), 0)
                 FROM orders o WHERE o.ticket_type_id = tt.id) AS committed
         FROM ticket_types tt WHERE tt.event_id = ? FOR UPDATE`,
          [req.params.id],
        );
        const currentTypes = existingRows as Array<{ id: number; committed: number }>;
        const existingIds = new Set(currentTypes.map((type) => Number(type.id)));
        const committedById = new Map(currentTypes.map((type) => [Number(type.id), Number(type.committed)]));
        const submittedIds = new Set<number>();
        for (const type of ticketTypes) {
          if (type.id && (!existingIds.has(type.id) || submittedIds.has(type.id))) {
            await connection.rollback();
            return res.status(400).json({ error: "Kategori tiket tidak valid atau duplikat." });
          }
          if (type.id) {
            if (type.capacity < (committedById.get(type.id) ?? 0)) {
              await connection.rollback();
              return res.status(409).json({
                error: `Kuota kategori ${type.name} tidak boleh di bawah tiket terjual atau reservasi aktif.`,
              });
            }
            submittedIds.add(type.id);
          }
        }
        for (const type of ticketTypes) {
          if (type.id) {
            await connection.execute(
              `UPDATE ticket_types SET name = ?, description = ?, price = ?, capacity = ?, is_active = 1
             WHERE id = ? AND event_id = ?`,
              [type.name, type.description ?? null, type.price, type.capacity, type.id, req.params.id],
            );
          } else {
            await connection.execute(
              `INSERT INTO ticket_types (event_id, name, description, price, capacity)
             VALUES (?, ?, ?, ?, ?)`,
              [req.params.id, type.name, type.description ?? null, type.price, type.capacity],
            );
          }
        }
        const omittedIds = [...existingIds].filter((id) => !submittedIds.has(id));
        if (omittedIds.length) {
          await connection.query(
            `UPDATE ticket_types SET is_active = 0 WHERE event_id = ? AND id IN (${omittedIds.map(() => "?").join(",")})`,
            [req.params.id, ...omittedIds],
          );
        }
      } else {
        const [quotaRows] = await connection.execute(
          "SELECT COALESCE(SUM(capacity), 0) AS total FROM ticket_types WHERE event_id = ? AND is_active = 1",
          [req.params.id],
        );
        if (Number((quotaRows as Array<{ total: number }>)[0].total) > capacity) {
          await connection.rollback();
          return res
            .status(409)
            .json({ error: "Kapasitas acara tidak boleh lebih kecil dari total kuota kategori aktif." });
        }
      }
      await connection.execute(
        "INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES (?, 'event.updated', 'event', ?, ?)",
        [
          req.user!.id,
          req.params.id,
          JSON.stringify({
            fields: fields.map(([key]) => key),
            ticket_types_updated: Boolean(parsed.data.ticket_types),
          }),
        ],
      );
      await connection.commit();
      res.json({ success: true });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    next(error);
  }
});
