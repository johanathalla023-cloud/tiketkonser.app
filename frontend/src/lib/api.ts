export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const request = () =>
    fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
      cache: "no-store",
    });
  let response = await request();
  const canRefresh =
    response.status === 401 &&
    !["/auth/login", "/auth/register", "/auth/refresh", "/auth/logout"].includes(path);

  if (canRefresh) {
    const refreshed = await fetch(`${API_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    });
    if (refreshed.ok) response = await request();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Permintaan gagal. Silakan coba kembali.");
  return data as T;
}

export type User = {
  id: number;
  name: string;
  email: string;
  role:
    | "customer"
    | "super_admin"
    | "event_admin"
    | "finance"
    | "ticketing_staff"
    | "marketing_manager"
    | "customer_service"
    | "gate_staff";
  organization_id: number | null;
  permissions?: string[];
};

export type EventItem = {
  id: number;
  title: string;
  artist_name: string | null;
  category: string;
  slug: string;
  description: string;
  venue: string;
  city: string;
  starts_at: string;
  ends_at: string;
  price: number;
  capacity: number;
  available: number;
  image_url: string | null;
  status: string;
  is_featured?: boolean;
  tickets_sold?: number;
};

export type TicketType = {
  id: number;
  name: string;
  description: string | null;
  price: number;
  capacity: number;
  available: number;
};

export type UserOrder = {
  id: number;
  quantity: number;
  unit_price: number;
  service_fee_amount: number;
  discount_amount: number;
  promo_code: string | null;
  total_amount: number;
  status: "pending" | "paid" | "expired" | "cancelled";
  payment_type: string | null;
  transaction_id: string | null;
  created_at: string;
  paid_at: string | null;
  title: string;
  slug: string;
  starts_at: string;
  venue: string;
  city: string;
  ticket_type: string;
};

export function formatRupiah(amount: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
