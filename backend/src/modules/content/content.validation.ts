import { z } from "zod";

const httpUrl = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value));

export const createBannerSchema = z.object({
  title: z.string().trim().min(2).max(180),
  subtitle: z.string().trim().max(255).nullable().optional(),
  image_url: httpUrl.max(1000),
  link_url: httpUrl.max(1000).nullable().optional(),
  sort_order: z.number().int().min(0).max(10000).default(0),
  is_active: z.boolean().default(true),
});

export const updateBannerSchema = z
  .object({
    title: z.string().trim().min(2).max(180).optional(),
    subtitle: z.string().trim().max(255).nullable().optional(),
    image_url: httpUrl.max(1000).optional(),
    link_url: httpUrl.max(1000).nullable().optional(),
    sort_order: z.number().int().min(0).max(10000).optional(),
    is_active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const bannerIdSchema = z.coerce.number().int().positive();
