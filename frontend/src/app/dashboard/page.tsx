"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { API_URL, api, formatDate, formatRupiah, type User } from "@/lib/api";

type Summary = {
  stats: { events: number; tickets_sold: number; revenue: number; pending_orders: number };
  events: Array<{
    id: number;
    title: string;
    slug: string;
    city: string;
    starts_at: string;
    status: string;
    price: number;
    capacity: number;
    sold: number;
  }>;
  orders: Array<{
    id: number;
    quantity: number;
    total_amount: number;
    status: string;
    created_at: string;
    customer: string;
    event: string;
  }>;
};
type Organization = { id: number; name: string };
type ManagedUser = {
  id: number;
  name: string;
  email: string;
  role: User["role"];
  organization_id: number | null;
  is_active: number;
};
type ManagedRole = { code: User["role"]; name: string; description: string; permissions: string[] };
type PermissionInfo = { code: string; description: string };
type Banner = {
  id: number;
  title: string;
  subtitle: string | null;
  image_url: string;
  link_url: string | null;
  sort_order: number;
  is_active: number;
};
type Transaction = {
  id: number;
  quantity: number;
  total_amount: number;
  status: string;
  created_at: string;
  customer: string;
  email: string;
  event: string;
  payment_type: string | null;
};
type Refund = {
  id: number;
  order_id: number;
  amount: number;
  reason: string;
  status: string;
  customer: string;
  event: string;
};
type SupportTicket = {
  id: number;
  order_id: number | null;
  subject: string;
  initial_message: string;
  status: string;
  customer: string;
  customer_email: string;
};
type ManagedTicket = {
  id: number;
  status: string;
  order_id: number;
  order_status: string;
  event_id: number;
  event: string;
  starts_at: string;
  ticket_type: string;
  customer: string;
  customer_email: string;
};
type Scan = {
  id: number;
  status: string;
  checked_in_at: string;
  event_id: number;
  event: string;
  scanned_by: string | null;
  ticket_type: string;
};
type AuditLog = {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | Record<string, unknown> | null;
  actor_name: string | null;
  created_at: string;
};
type Promo = {
  id: number;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  max_uses: number | null;
  is_active: number;
  used: number;
};
type NewEvent = {
  title: string;
  artist_name: string;
  category: string;
  slug: string;
  description: string;
  venue: string;
  city: string;
  starts_at: string;
  ends_at: string;
  price: string;
  capacity: string;
  image_url: string;
  is_featured: boolean;
};
type NewTicketType = { id?: number; name: string; description: string; price: string; capacity: string };
const emptyEvent: NewEvent = {
  title: "",
  artist_name: "",
  category: "Pop",
  slug: "",
  description: "",
  venue: "",
  city: "Jakarta",
  starts_at: "",
  ends_at: "",
  price: "",
  capacity: "",
  image_url: "",
  is_featured: false,
};
const baseTicketType: NewTicketType = { name: "Regular", description: "", price: "", capacity: "" };
const roleOptions: Array<{ code: User["role"]; name: string }> = [
  { code: "customer", name: "Pengunjung" },
  { code: "super_admin", name: "Super Admin" },
  { code: "event_admin", name: "Admin Event" },
  { code: "finance", name: "Finance" },
  { code: "ticketing_staff", name: "Ticketing Staff" },
  { code: "marketing_manager", name: "Marketing / Content Manager" },
  { code: "customer_service", name: "Customer Service" },
  { code: "gate_staff", name: "Gate Staff" },
];
const superOnlyPermissions = new Set([
  "events:assign",
  "events:publish",
  "users:manage",
  "roles:manage",
  "organizations:manage",
  "audit:read",
  "payment:manage",
]);

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [permissionCatalog, setPermissionCatalog] = useState<PermissionInfo[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refunds, setRefunds] = useState<Refund[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [managedTickets, setManagedTickets] = useState<ManagedTicket[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<{
    is_enabled: number;
    environment: string;
    server_key_configured: boolean;
    client_key_configured: boolean;
  } | null>(null);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [eventForm, setEventForm] = useState<NewEvent>(emptyEvent);
  const [eventTicketTypes, setEventTicketTypes] = useState<NewTicketType[]>([baseTicketType]);
  const [showEventForm, setShowEventForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [editingEventStatus, setEditingEventStatus] = useState("draft");
  const [organizationId, setOrganizationId] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [assignments, setAssignments] = useState<Array<{ user_id: number; role_code: string }>>([]);
  const [assignmentDraft, setAssignmentDraft] = useState({ user_id: "", role_code: "gate_staff" });
  const [bannerForm, setBannerForm] = useState({ title: "", subtitle: "", image_url: "", link_url: "" });
  const [refundForm, setRefundForm] = useState({ order_id: "", reason: "" });
  const [supportReply, setSupportReply] = useState<Record<number, string>>({});
  const [transactionFilter, setTransactionFilter] = useState("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [customerOrders, setCustomerOrders] = useState<Transaction[]>([]);
  const [newPromo, setNewPromo] = useState({
    code: "",
    discount_type: "percent",
    discount_value: "",
    max_uses: "",
  });
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "event_admin",
    organization_id: "",
  });
  const [eventFilter, setEventFilter] = useState("all");
  const [scanCode, setScanCode] = useState("");
  const [scanResult, setScanResult] = useState("");
  const [scanError, setScanError] = useState("");
  const [scannerOn, setScannerOn] = useState(false);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);

  async function loadDashboard() {
    const [me, data] = await Promise.all([api<{ user: User }>("/auth/me"), api<Summary>("/admin/overview")]);
    setUser(me.user);
    setSummary(data);
    const permissions = new Set(me.user.permissions ?? []);
    const requests: Promise<void>[] = [];
    if (permissions.has("users:manage")) {
      requests.push(
        (async () => {
          const [organizationResult, userResult, roleResult] = await Promise.all([
            api<{ organizations: Organization[] }>("/admin/organizations"),
            api<{ users: ManagedUser[] }>("/admin/users"),
            api<{ roles: ManagedRole[]; permissions: PermissionInfo[] }>("/admin/roles"),
          ]);
          setOrganizations(organizationResult.organizations);
          setUsers(userResult.users);
          setRoles(roleResult.roles);
          setPermissionCatalog(roleResult.permissions);
        })(),
      );
    }
    if (permissions.has("promos:manage")) {
      requests.push(api<{ promos: Promo[] }>("/admin/promos").then((result) => setPromos(result.promos)));
    }
    if (permissions.has("content:manage")) {
      requests.push(
        api<{ banners: Banner[] }>("/admin/banners").then((result) => setBanners(result.banners)),
      );
    }
    if (permissions.has("finance:read")) {
      requests.push(
        api<{ transactions: Transaction[] }>("/admin/transactions?limit=100").then((result) =>
          setTransactions(result.transactions),
        ),
      );
    }
    if (permissions.has("refunds:manage")) {
      requests.push(
        api<{ refunds: Refund[] }>("/admin/refunds").then((result) => setRefunds(result.refunds)),
      );
    }
    if (permissions.has("support:manage")) {
      requests.push(
        api<{ tickets: SupportTicket[] }>("/admin/support").then((result) =>
          setSupportTickets(result.tickets),
        ),
      );
    }
    if (permissions.has("tickets:read") && me.user.role !== "customer_service") {
      requests.push(
        api<{ tickets: ManagedTicket[] }>("/admin/tickets").then((result) =>
          setManagedTickets(result.tickets),
        ),
      );
      requests.push(api<{ scans: Scan[] }>("/tickets/scan-history").then((result) => setScans(result.scans)));
    }
    if (permissions.has("payment:manage")) {
      requests.push(
        api<{ config: NonNullable<typeof paymentConfig> }>("/admin/payment-config").then((result) =>
          setPaymentConfig(result.config),
        ),
      );
    }
    if (permissions.has("audit:read")) {
      requests.push(
        api<{ logs: AuditLog[] }>("/admin/audit-logs").then((result) => setAuditLogs(result.logs)),
      );
    }
    await Promise.all(requests);
  }
  useEffect(() => {
    loadDashboard()
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
    return () => {
      scannerRef.current?.stop().catch(() => undefined);
    };
  }, []);

  async function createEvent(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      await api(editingEventId ? `/events/${editingEventId}` : "/events", {
        method: editingEventId ? "PATCH" : "POST",
        body: JSON.stringify({
          ...eventForm,
          status:
            user?.role === "event_admin" ? "pending_review" : editingEventId ? editingEventStatus : "draft",
          starts_at: new Date(eventForm.starts_at).toISOString(),
          ends_at: new Date(eventForm.ends_at).toISOString(),
          price: Number(eventForm.price),
          capacity: Number(eventForm.capacity),
          ticket_types: eventTicketTypes.map((ticketType) => ({
            ...ticketType,
            price: Number(ticketType.price),
            capacity: Number(ticketType.capacity),
            description: ticketType.description || undefined,
          })),
          image_url: eventForm.image_url || undefined,
          ...(user?.role === "super_admin" && organizationId
            ? { organization_id: Number(organizationId) }
            : {}),
        }),
      });
      setEditingEventId(null);
      setEditingEventStatus("draft");
      setEventForm(emptyEvent);
      setEventTicketTypes([baseTicketType]);
      setShowEventForm(false);
      setNotice(
        editingEventId
          ? user?.role === "event_admin"
            ? "Perubahan konser diajukan kembali untuk persetujuan."
            : "Informasi konser berhasil diperbarui."
          : user?.role === "event_admin"
            ? "Konser diajukan untuk persetujuan publikasi."
            : "Konser disimpan sebagai draft.",
      );
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Konser tidak dapat disimpan.");
    }
  }

  async function editEvent(id: number) {
    setError("");
    try {
      const result = await api<{
        event: NewEvent & {
          id: number;
          status: string;
          starts_at: string;
          ends_at: string;
          event_capacity: number;
        };
        ticket_types: Array<{
          id: number;
          name: string;
          description: string | null;
          price: number;
          capacity: number;
          is_active: number;
        }>;
      }>(`/events/manage/${id}`);
      const toLocalInput = (value: string) => {
        const date = new Date(value);
        return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
      };
      setEventForm({
        title: result.event.title,
        artist_name: result.event.artist_name ?? "",
        category: result.event.category,
        slug: result.event.slug,
        description: result.event.description,
        venue: result.event.venue,
        city: result.event.city,
        starts_at: toLocalInput(result.event.starts_at),
        ends_at: toLocalInput(result.event.ends_at),
        price: String(result.event.price),
        capacity: String(result.event.event_capacity),
        image_url: result.event.image_url ?? "",
        is_featured: Boolean(result.event.is_featured),
      });
      setEventTicketTypes(
        result.ticket_types
          .filter((type) => type.is_active)
          .map((type) => ({
            id: type.id,
            name: type.name,
            description: type.description ?? "",
            price: String(type.price),
            capacity: String(type.capacity),
          })),
      );
      setEditingEventId(id);
      setEditingEventStatus(result.event.status);
      setShowEventForm(true);
      setTab("events");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data konser tidak dapat dimuat.");
    }
  }

  async function updateEvent(id: number, status: string) {
    try {
      await api(`/events/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      setNotice("Status konser diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status konser gagal diperbarui.");
    }
  }

  async function createOrganization(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/admin/organizations", { method: "POST", body: JSON.stringify({ name: organizationName }) });
      setOrganizationName("");
      setNotice("Organisasi berhasil dibuat.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Organisasi gagal dibuat.");
    }
  }

  async function createUser(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          ...newUser,
          organization_id: newUser.organization_id ? Number(newUser.organization_id) : null,
        }),
      });
      setNewUser({ name: "", email: "", password: "", role: "event_admin", organization_id: "" });
      setNotice("Akun pengelola berhasil dibuat.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Akun tidak dapat dibuat.");
    }
  }

  async function createPromo(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/admin/promos", {
        method: "POST",
        body: JSON.stringify({
          ...newPromo,
          discount_value: Number(newPromo.discount_value),
          max_uses: newPromo.max_uses ? Number(newPromo.max_uses) : null,
        }),
      });
      setNewPromo({ code: "", discount_type: "percent", discount_value: "", max_uses: "" });
      setNotice("Kode promo berhasil dibuat.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kode promo tidak dapat dibuat.");
    }
  }

  async function togglePromo(promo: Promo) {
    try {
      await api(`/admin/promos/${promo.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !promo.is_active }),
      });
      await loadDashboard();
      setNotice("Status kode promo diperbarui.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status promo gagal diperbarui.");
    }
  }

  async function updateUser(id: number, patch: { role?: User["role"]; is_active?: boolean }) {
    try {
      await api(`/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
      setNotice("Akun berhasil diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Akun tidak dapat diperbarui.");
      await loadDashboard();
    }
  }

  async function updateRolePermissions(role: ManagedRole, permission: string) {
    const updated = role.permissions.includes(permission)
      ? role.permissions.filter((item) => item !== permission)
      : [...role.permissions, permission];
    try {
      await api(`/admin/roles/${role.code}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permissions: updated }),
      });
      await loadDashboard();
      setNotice(`Permission role ${role.name} diperbarui.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Permission role gagal diperbarui.");
    }
  }

  async function loadAssignments(eventId: string) {
    setSelectedEventId(eventId);
    setAssignments([]);
    if (!eventId) return;
    try {
      const result = await api<{ assignments: Array<{ user_id: number; role_code: string }> }>(
        `/admin/events/${eventId}/assignments`,
      );
      setAssignments(result.assignments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Penugasan event tidak dapat dimuat.");
    }
  }

  function addAssignment() {
    if (!assignmentDraft.user_id) return;
    const assignment = {
      user_id: Number(assignmentDraft.user_id),
      role_code: assignmentDraft.role_code,
    };
    if (
      !assignments.some(
        (item) => item.user_id === assignment.user_id && item.role_code === assignment.role_code,
      )
    ) {
      setAssignments((current) => [...current, assignment]);
    }
  }

  async function saveAssignments() {
    if (!selectedEventId) return;
    try {
      await api(`/admin/events/${selectedEventId}/assignments`, {
        method: "PUT",
        body: JSON.stringify({ assignments }),
      });
      setNotice("Penugasan event berhasil disimpan.");
      await loadAssignments(selectedEventId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Penugasan event gagal disimpan.");
    }
  }

  async function createBanner(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/admin/banners", {
        method: "POST",
        body: JSON.stringify({
          ...bannerForm,
          subtitle: bannerForm.subtitle || null,
          link_url: bannerForm.link_url || null,
        }),
      });
      setBannerForm({ title: "", subtitle: "", image_url: "", link_url: "" });
      setNotice("Banner homepage berhasil dibuat.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Banner gagal dibuat.");
    }
  }

  async function toggleBanner(banner: Banner) {
    try {
      await api(`/admin/banners/${banner.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !banner.is_active }),
      });
      await loadDashboard();
      setNotice("Status banner diperbarui.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status banner gagal diperbarui.");
    }
  }

  async function createRefund(event: React.FormEvent) {
    event.preventDefault();
    try {
      await api("/admin/refunds", {
        method: "POST",
        body: JSON.stringify({ order_id: Number(refundForm.order_id), reason: refundForm.reason }),
      });
      setRefundForm({ order_id: "", reason: "" });
      setNotice("Pengajuan refund berhasil dikirim ke Finance.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pengajuan refund gagal dibuat.");
    }
  }

  async function updateRefund(id: number, action: string) {
    try {
      await api(`/admin/refunds/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          action,
          note: action === "reject" ? "Ditolak setelah pemeriksaan Finance." : "Pembaruan oleh Finance.",
        }),
      });
      setNotice("Pengajuan refund diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pengajuan refund gagal diperbarui.");
    }
  }

  async function updateSupport(ticket: SupportTicket) {
    const reply = supportReply[ticket.id]?.trim();
    try {
      await api(`/admin/support/${ticket.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: reply ? "in_progress" : ticket.status,
          ...(reply ? { message: reply } : {}),
        }),
      });
      setSupportReply((current) => ({ ...current, [ticket.id]: "" }));
      setNotice("Penanganan support ticket diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Support ticket gagal diperbarui.");
    }
  }

  async function searchTickets() {
    try {
      const result = await api<{ tickets: ManagedTicket[] }>(
        `/admin/tickets${ticketSearch ? `?search=${encodeURIComponent(ticketSearch.trim())}` : ""}`,
      );
      setManagedTickets(result.tickets);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data tiket tidak dapat dimuat.");
    }
  }

  async function searchOrders() {
    try {
      const result = await api<{ orders: Transaction[] }>(
        `/admin/orders?search=${encodeURIComponent(orderSearch.trim())}`,
      );
      setCustomerOrders(result.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pesanan tidak dapat ditemukan.");
    }
  }

  async function replaceTicket(ticketId: number) {
    const reason = window.prompt("Jelaskan alasan penggantian tiket (minimal 5 karakter):");
    if (!reason) return;
    try {
      await api(`/admin/tickets/${ticketId}/replace`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setNotice("Tiket pengganti berhasil diterbitkan.");
      await searchTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tiket tidak dapat diganti.");
    }
  }

  async function reconcileTransaction(id: number) {
    const note = window.prompt("Catatan pemeriksaan rekonsiliasi:");
    if (!note || note.trim().length < 3) return;
    try {
      await api(`/admin/transactions/${id}/reconcile`, {
        method: "POST",
        body: JSON.stringify({ result: "matched", note: note.trim() }),
      });
      setNotice("Rekonsiliasi transaksi dicatat.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rekonsiliasi gagal dicatat.");
    }
  }

  async function downloadTransactions() {
    try {
      const response = await fetch(`${API_URL}/admin/transactions/export.csv`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Laporan transaksi tidak dapat diunduh.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "konserku-transactions.csv";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Laporan transaksi gagal diunduh.");
    }
  }

  async function togglePaymentGateway() {
    if (!paymentConfig) return;
    try {
      await api("/admin/payment-config", {
        method: "PATCH",
        body: JSON.stringify({ is_enabled: !paymentConfig.is_enabled }),
      });
      setNotice("Status payment gateway diperbarui.");
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Konfigurasi payment gateway gagal diperbarui.");
    }
  }

  async function validateTicket(code = scanCode) {
    if (!code.trim()) {
      setScanError("Masukkan kode tiket atau pindai QR code.");
      return;
    }
    setScanError("");
    setScanResult("");
    try {
      const result = await api<{ success: boolean; event: string }>("/tickets/check-in", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim(),
          ...(selectedEventId ? { event_id: Number(selectedEventId) } : {}),
        }),
      });
      setScanResult(`Valid — ${result.event}. Tiket telah digunakan.`);
      setScanCode("");
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Tiket tidak dapat divalidasi.");
    }
  }

  async function toggleScanner() {
    if (scannerOn) {
      await scannerRef.current?.stop();
      scannerRef.current?.clear();
      scannerRef.current = null;
      setScannerOn(false);
      return;
    }
    setScanError("");
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode("ticket-scanner");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decoded) => {
          await scanner.stop();
          scanner.clear();
          scannerRef.current = null;
          setScannerOn(false);
          setScanCode(decoded);
          await validateTicket(decoded);
        },
        () => undefined,
      );
      setScannerOn(true);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Kamera tidak dapat diakses.");
    }
  }

  if (loading)
    return (
      <main className="page-wrap">
        <div className="empty-state">Memuat dashboard...</div>
      </main>
    );
  if (error && !user)
    return (
      <main className="page-wrap">
        <div className="notice notice-error">{error}</div>
        <Link href="/login">Masuk sebagai pengelola →</Link>
      </main>
    );
  if (!user || user.role === "customer")
    return (
      <main className="page-wrap">
        <div className="notice notice-error">Dashboard hanya tersedia untuk akun pengelola dan petugas.</div>
        <Link href="/">Kembali ke konser</Link>
      </main>
    );

  const isAdmin = user.role === "super_admin";
  const hasPermission = (permission: string) => user.permissions?.includes(permission) ?? false;
  const canManageEvents = hasPermission("events:manage");
  const roleLabel = {
    super_admin: "Super Admin",
    customer: "Pengunjung",
    event_admin: "Admin Event",
    finance: "Finance",
    ticketing_staff: "Ticketing Staff",
    marketing_manager: "Marketing / Content Manager",
    customer_service: "Customer Service",
    gate_staff: "Gate Staff",
  }[user.role];
  const visibleEvents =
    summary?.events.filter((item) => eventFilter === "all" || item.status === eventFilter) ?? [];
  const statCards: Array<[string, string | number, string, string]> = isAdmin
    ? [
        ["Konser", summary?.stats.events ?? 0, "♫", "Seluruh platform"],
        ["Tiket terjual", summary?.stats.tickets_sold ?? 0, "▤", "Semua event"],
        ["Pendapatan", formatRupiah(Number(summary?.stats.revenue ?? 0)), "↗", "Transaksi berhasil"],
        ["Pesanan menunggu", summary?.stats.pending_orders ?? 0, "◷", "Perlu dipantau"],
      ]
    : user.role === "event_admin"
      ? [
          ["Event ditugaskan", summary?.stats.events ?? 0, "♫", "Akses sesuai assignment"],
          ["Tiket terjual", summary?.stats.tickets_sold ?? 0, "▤", "Event yang dikelola"],
          [
            "Menunggu approval",
            summary?.events.filter((event) => event.status === "pending_review").length ?? 0,
            "◷",
            "Ajukan ke Super Admin",
          ],
          [
            "Event aktif",
            summary?.events.filter((event) => event.status === "published").length ?? 0,
            "↗",
            "Sudah dipublikasi",
          ],
        ]
      : user.role === "finance"
        ? [
            ["Pendapatan", formatRupiah(Number(summary?.stats.revenue ?? 0)), "↗", "Transaksi berhasil"],
            ["Menunggu", summary?.stats.pending_orders ?? 0, "◷", "Pembayaran pending"],
            ["Transaksi terbaru", transactions.length, "▤", "Maksimal 100 data"],
            [
              "Refund terbuka",
              refunds.filter((refund) => !["processed", "rejected"].includes(refund.status)).length,
              "↩",
              "Perlu ditinjau",
            ],
          ]
        : user.role === "ticketing_staff"
          ? [
              ["Event ditugaskan", summary?.stats.events ?? 0, "♫", "Akses terbatas"],
              ["Tiket terjual", summary?.stats.tickets_sold ?? 0, "▤", "Event yang ditangani"],
              ["Tiket diperiksa", managedTickets.length, "♧", "Data terbaru"],
              ["Penggantian", "Sesuai kebijakan", "↔", "Hanya sebelum event"],
            ]
          : user.role === "marketing_manager"
            ? [
                ["Kode promo", promos.length, "%", "Dikelola marketing"],
                [
                  "Pemakaian promo",
                  promos.reduce((sum, promo) => sum + Number(promo.used), 0),
                  "↗",
                  "Transaksi berhasil",
                ],
                ["Banner homepage", banners.length, "▧", "Konten kampanye"],
                [
                  "Banner aktif",
                  banners.filter((banner) => banner.is_active).length,
                  "✓",
                  "Tampil di website",
                ],
              ]
            : user.role === "customer_service"
              ? [
                  [
                    "Support aktif",
                    supportTickets.filter((ticket) => !["resolved", "closed"].includes(ticket.status)).length,
                    "?",
                    "Perlu tindak lanjut",
                  ],
                  [
                    "Support selesai",
                    supportTickets.filter((ticket) => ["resolved", "closed"].includes(ticket.status)).length,
                    "✓",
                    "Ditangani",
                  ],
                  ["Pencarian pesanan", "ID / email", "▤", "Data ditampilkan saat dicari"],
                  ["Refund", "Pengajuan", "↩", "Diteruskan ke Finance"],
                ]
              : [
                  ["Event ditugaskan", summary?.stats.events ?? 0, "♫", "Pilih sebelum scan"],
                  ["Scan tercatat", scans.length, "⌗", "Riwayat check-in"],
                  [
                    "Event aktif",
                    summary?.events.filter((event) => event.status === "published").length ?? 0,
                    "✓",
                    "Akses gate",
                  ],
                  ["Validasi", "Sekali pakai", "▤", "QR tiket"],
                ];
  const overviewDescription: Record<User["role"], string> = {
    customer: "Ringkasan akun pengunjung.",
    super_admin: "Kontrol penuh akun, event, transaksi, dan konfigurasi platform.",
    event_admin: "Kelola event yang ditugaskan dan ajukan publikasi untuk persetujuan.",
    finance: "Pantau pembayaran, pendapatan, rekonsiliasi, dan pengajuan refund.",
    ticketing_staff: "Periksa tiket terjual dan tangani penggantian sesuai kebijakan.",
    marketing_manager: "Kelola konten homepage, banner, dan performa kode promo.",
    customer_service: "Tangani support ticket, pesanan pelanggan, dan eskalasi refund.",
    gate_staff: "Pilih event yang ditugaskan, validasi tiket, dan pantau riwayat scan.",
  };
  const tabs: string[][] = [
    ["overview", "Ringkasan"],
    ...(hasPermission("events:read") ? [["events", "Konser"]] : []),
    ...(hasPermission("finance:read") || hasPermission("orders:read")
      ? [["orders", hasPermission("finance:read") ? "Transaksi" : "Pesanan"]]
      : []),
    ...(hasPermission("tickets:read") ? [["tickets", "Tiket terjual"]] : []),
    ...(hasPermission("tickets:check-in") ? [["scanner", "Scanner"]] : []),
    ...(hasPermission("refunds:manage") || hasPermission("refunds:request") ? [["refunds", "Refund"]] : []),
    ...(hasPermission("support:manage") ? [["support", "Support"]] : []),
    ...(hasPermission("promos:manage") ? [["promos", "Kode promo"]] : []),
    ...(hasPermission("content:manage") ? [["content", "Konten homepage"]] : []),
    ...(hasPermission("users:manage") ? [["users", "Pengguna & organisasi"]] : []),
    ...(hasPermission("roles:manage") ? [["roles", "Roles & permissions"]] : []),
    ...(hasPermission("events:assign") ? [["assignments", "Penugasan event"]] : []),
    ...(hasPermission("audit:read") ? [["audit", "Audit log"]] : []),
    ...(hasPermission("payment:manage") ? [["payment", "Payment gateway"]] : []),
  ];

  return (
    <main className="dashboard-page">
      <aside className="dashboard-sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark">K</span>
          <span>
            konserku<span className="brand-dot">.</span>
          </span>
        </Link>
        <div className="sidebar-account">
          <span className="avatar">{user.name[0].toUpperCase()}</span>
          <div>
            <strong>{user.name}</strong>
            <small>{roleLabel}</small>
          </div>
        </div>
        <span className="sidebar-label">WORKSPACE</span>
        <nav className="dashboard-nav">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "active" : ""}
              onClick={() => {
                setTab(key);
                setError("");
                setNotice("");
              }}
            >
              <span>
                {
                  (
                    {
                      overview: "▦",
                      events: "♫",
                      orders: "▤",
                      tickets: "♧",
                      users: "♙",
                      scanner: "⌗",
                      refunds: "↩",
                      support: "?",
                      promos: "%",
                      content: "▧",
                      roles: "♜",
                      assignments: "↔",
                      audit: "≡",
                      payment: "$",
                    } as Record<string, string>
                  )[key]
                }
              </span>
              {label}
            </button>
          ))}
        </nav>
        <Link className="sidebar-back" href="/">
          ← Kembali ke website
        </Link>
      </aside>
      <section className="dashboard-main">
        <header className="dashboard-top">
          <div>
            <span className="eyebrow eyebrow-dark">WORKSPACE · {roleLabel.toUpperCase()}</span>
            <h1>{tabs.find(([key]) => key === tab)?.[1]}</h1>
          </div>
          <Link className="button button-dark button-small" href="/#konser">
            Lihat website ↗
          </Link>
        </header>
        {error && (
          <div className="notice notice-error dashboard-notice">
            {error}
            <button onClick={() => setError("")}>×</button>
          </div>
        )}
        {notice && (
          <div className="notice notice-success dashboard-notice">
            {notice}
            <button onClick={() => setNotice("")}>×</button>
          </div>
        )}

        {tab === "overview" && (
          <>
            <div className="welcome-panel">
              <div>
                <span className="eyebrow">RUANG KENDALIMU</span>
                <h2>Halo, {user.name.split(" ")[0]}.</h2>
                <p>{overviewDescription[user.role]}</p>
              </div>
              <span className="welcome-symbol">✳</span>
            </div>
            <div className="stats-grid">
              {statCards.map(([label, value, icon, detail]) => (
                <article className="stat-card" key={String(label)}>
                  <span className="stat-icon">{icon}</span>
                  <span>{label}</span>
                  <strong>{value}</strong>
                  <small>{detail}</small>
                </article>
              ))}
            </div>
            {hasPermission("events:read") && (
              <section className="dash-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Konser terdekat</h2>
                    <p>Acara yang sedang kamu kelola</p>
                  </div>
                  <button className="text-button" onClick={() => setTab("events")}>
                    Semua konser →
                  </button>
                </div>
                <EventTable
                  events={summary?.events.slice(0, 5) ?? []}
                  onStatus={updateEvent}
                  onEdit={editEvent}
                  canManage={canManageEvents}
                  canPublish={isAdmin}
                />
              </section>
            )}
            {(hasPermission("finance:read") || isAdmin) && (
              <section className="dash-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Pesanan terbaru</h2>
                    <p>Aktivitas transaksi pengunjung</p>
                  </div>
                  <button className="text-button" onClick={() => setTab("orders")}>
                    Semua pesanan →
                  </button>
                </div>
                <OrderTable orders={summary?.orders.slice(0, 5) ?? []} />
              </section>
            )}
          </>
        )}

        {tab === "events" && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Manajemen konser</h2>
                <p>Kelola jadwal, ketersediaan, dan publikasi acara</p>
              </div>
              <div className="panel-actions">
                <select value={eventFilter} onChange={(e) => setEventFilter(e.target.value)}>
                  <option value="all">Semua status</option>
                  <option value="published">Dipublikasikan</option>
                  <option value="draft">Draft</option>
                  <option value="pending_review">Menunggu persetujuan</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
                {canManageEvents && (
                  <button
                    className="button button-dark button-small"
                    onClick={() => {
                      if (showEventForm) {
                        setShowEventForm(false);
                        setEditingEventId(null);
                        setEventForm(emptyEvent);
                        setEventTicketTypes([baseTicketType]);
                      } else {
                        setEditingEventId(null);
                        setEventForm(emptyEvent);
                        setEventTicketTypes([baseTicketType]);
                        setShowEventForm(true);
                      }
                    }}
                  >
                    {showEventForm ? "Tutup" : "+ Tambah konser"}
                  </button>
                )}
              </div>
            </div>
            {showEventForm && (
              <form className="event-form" onSubmit={createEvent}>
                <h2>{editingEventId ? "Edit informasi konser" : "Tambah konser baru"}</h2>
                <div className="form-grid">
                  <label>
                    Nama konser
                    <input
                      required
                      minLength={3}
                      value={eventForm.title}
                      onChange={(e) =>
                        setEventForm({
                          ...eventForm,
                          title: e.target.value,
                          slug: e.target.value
                            .toLowerCase()
                            .trim()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/(^-|-$)/g, ""),
                        })
                      }
                      placeholder="Contoh: Senja di Panggung"
                    />
                  </label>
                  <label>
                    Nama artis
                    <input
                      value={eventForm.artist_name}
                      onChange={(e) => setEventForm({ ...eventForm, artist_name: e.target.value })}
                      placeholder="Nama artis atau performer"
                    />
                  </label>
                  <label>
                    Slug URL
                    <input
                      required
                      pattern="[a-z0-9-]+"
                      value={eventForm.slug}
                      onChange={(e) => setEventForm({ ...eventForm, slug: e.target.value })}
                    />
                  </label>
                  <label>
                    Kategori acara
                    <select
                      value={eventForm.category}
                      onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                    >
                      {["Pop", "Rock", "Indie", "Jazz", "EDM", "Festival", "Klasik", "Lainnya"].map(
                        (category) => (
                          <option key={category}>{category}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Venue
                    <input
                      required
                      value={eventForm.venue}
                      onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    />
                  </label>
                  <label>
                    Kota
                    <input
                      required
                      value={eventForm.city}
                      onChange={(e) => setEventForm({ ...eventForm, city: e.target.value })}
                    />
                  </label>
                  <label>
                    Waktu mulai
                    <input
                      type="datetime-local"
                      required
                      value={eventForm.starts_at}
                      onChange={(e) => setEventForm({ ...eventForm, starts_at: e.target.value })}
                    />
                  </label>
                  <label>
                    Waktu selesai
                    <input
                      type="datetime-local"
                      required
                      value={eventForm.ends_at}
                      onChange={(e) => setEventForm({ ...eventForm, ends_at: e.target.value })}
                    />
                  </label>
                  <label>
                    Harga tiket (IDR)
                    <input
                      type="number"
                      min="1"
                      required
                      value={eventForm.price}
                      onChange={(e) => {
                        setEventForm({ ...eventForm, price: e.target.value });
                        setEventTicketTypes((current) =>
                          current.map((type, index) =>
                            index === 0 ? { ...type, price: e.target.value } : type,
                          ),
                        );
                      }}
                    />
                  </label>
                  <label>
                    Kapasitas tiket
                    <input
                      type="number"
                      min="1"
                      required
                      value={eventForm.capacity}
                      onChange={(e) => {
                        setEventForm({ ...eventForm, capacity: e.target.value });
                        setEventTicketTypes((current) =>
                          current.map((type, index) =>
                            index === 0 ? { ...type, capacity: e.target.value } : type,
                          ),
                        );
                      }}
                    />
                  </label>
                  <label className="form-wide">
                    URL gambar poster
                    <input
                      type="url"
                      value={eventForm.image_url}
                      onChange={(e) => setEventForm({ ...eventForm, image_url: e.target.value })}
                      placeholder="https://..."
                    />
                  </label>
                  {isAdmin && (
                    <label className="featured-checkbox">
                      <input
                        type="checkbox"
                        checked={eventForm.is_featured}
                        onChange={(e) => setEventForm({ ...eventForm, is_featured: e.target.checked })}
                      />
                      Tampilkan sebagai konser pilihan
                    </label>
                  )}
                  <label className="form-wide">
                    Deskripsi
                    <textarea
                      required
                      minLength={20}
                      rows={4}
                      value={eventForm.description}
                      onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                      placeholder="Ceritakan tentang konser ini..."
                    />
                  </label>
                  {isAdmin && (
                    <label>
                      Organisasi
                      <select value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
                        <option value="">Tanpa organisasi</option>
                        {organizations.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="ticket-type-editor">
                  <div className="panel-heading">
                    <div>
                      <h2>Kategori tiket</h2>
                      <p>Total kuota kategori tidak boleh melebihi kapasitas acara.</p>
                    </div>
                    <button
                      type="button"
                      className="button button-outline button-small"
                      disabled={eventTicketTypes.length >= 10}
                      onClick={() =>
                        setEventTicketTypes((current) => [
                          ...current,
                          { name: "", description: "", price: "", capacity: "" },
                        ])
                      }
                    >
                      + Tambah kategori
                    </button>
                  </div>
                  {eventTicketTypes.map((ticketType, index) => (
                    <div className="ticket-type-row" key={index}>
                      <label>
                        Nama kategori
                        <input
                          required
                          minLength={2}
                          value={ticketType.name}
                          onChange={(e) =>
                            setEventTicketTypes((current) =>
                              current.map((type, row) =>
                                row === index ? { ...type, name: e.target.value } : type,
                              ),
                            )
                          }
                          placeholder="Regular / VIP"
                        />
                      </label>
                      <label>
                        Harga
                        <input
                          required
                          type="number"
                          min="1"
                          value={ticketType.price}
                          onChange={(e) =>
                            setEventTicketTypes((current) =>
                              current.map((type, row) =>
                                row === index ? { ...type, price: e.target.value } : type,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Kuota
                        <input
                          required
                          type="number"
                          min="1"
                          value={ticketType.capacity}
                          onChange={(e) =>
                            setEventTicketTypes((current) =>
                              current.map((type, row) =>
                                row === index ? { ...type, capacity: e.target.value } : type,
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Deskripsi
                        <input
                          value={ticketType.description}
                          onChange={(e) =>
                            setEventTicketTypes((current) =>
                              current.map((type, row) =>
                                row === index ? { ...type, description: e.target.value } : type,
                              ),
                            )
                          }
                          placeholder="Benefit tiket (opsional)"
                        />
                      </label>
                      {index > 0 && (
                        <button
                          type="button"
                          className="table-action"
                          onClick={() =>
                            setEventTicketTypes((current) => current.filter((_, row) => row !== index))
                          }
                        >
                          Hapus
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button className="button button-accent">
                  {editingEventId
                    ? user.role === "event_admin"
                      ? "Simpan & ajukan persetujuan →"
                      : "Simpan perubahan →"
                    : user.role === "event_admin"
                      ? "Ajukan publikasi →"
                      : "Simpan sebagai draft →"}
                </button>
              </form>
            )}
            <EventTable
              events={visibleEvents}
              onStatus={updateEvent}
              onEdit={editEvent}
              canManage={canManageEvents}
              canPublish={isAdmin}
            />
          </section>
        )}

        {tab === "orders" && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>{hasPermission("finance:read") ? "Transaksi & pembayaran" : "Pemeriksaan pesanan"}</h2>
                <p>
                  {hasPermission("finance:read")
                    ? "Laporan transaksi seluruh platform"
                    : "Cari berdasarkan ID pesanan atau email pelanggan."}
                </p>
              </div>
              {hasPermission("finance:read") && (
                <button
                  className="button button-outline button-small"
                  onClick={() => void downloadTransactions()}
                >
                  Unduh CSV
                </button>
              )}
            </div>
            {hasPermission("finance:read") ? (
              <>
                <select
                  className="dashboard-filter"
                  value={transactionFilter}
                  onChange={(event) => setTransactionFilter(event.target.value)}
                >
                  <option value="all">Semua status</option>
                  <option value="paid">Berhasil</option>
                  <option value="pending">Menunggu</option>
                  <option value="expired">Kedaluwarsa</option>
                  <option value="cancelled">Dibatalkan</option>
                </select>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Transaksi</th>
                        <th>Pelanggan</th>
                        <th>Konser</th>
                        <th>Status</th>
                        <th>Total</th>
                        {hasPermission("finance:reconcile") && <th>Rekonsiliasi</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {transactions
                        .filter(
                          (transaction) =>
                            transactionFilter === "all" || transaction.status === transactionFilter,
                        )
                        .map((transaction) => (
                          <tr key={transaction.id}>
                            <td>
                              <strong>#{transaction.id}</strong>
                              <small>
                                {formatDate(transaction.created_at)} ·{" "}
                                {transaction.payment_type || "Belum dibayar"}
                              </small>
                            </td>
                            <td>
                              {transaction.customer}
                              <small>{transaction.email}</small>
                            </td>
                            <td>{transaction.event}</td>
                            <td>
                              <span className={`table-status status-${transaction.status}`}>
                                {transaction.status}
                              </span>
                            </td>
                            <td>{formatRupiah(transaction.total_amount)}</td>
                            {hasPermission("finance:reconcile") && (
                              <td>
                                <button
                                  className="table-action"
                                  onClick={() => void reconcileTransaction(transaction.id)}
                                >
                                  Catat pemeriksaan
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
                {!transactions.length && <div className="table-empty">Belum ada transaksi.</div>}
              </>
            ) : (
              <>
                <form
                  className="inline-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void searchOrders();
                  }}
                >
                  <input
                    value={orderSearch}
                    onChange={(event) => setOrderSearch(event.target.value)}
                    placeholder="ID pesanan atau email pelanggan"
                    required
                    minLength={3}
                  />
                  <button className="button button-dark button-small">Cari</button>
                </form>
                <TransactionTable transactions={customerOrders} />
              </>
            )}
          </section>
        )}

        {tab === "tickets" && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Tiket terjual & bantuan tiket</h2>
                <p>Data dibatasi ke event yang ditugaskan atau pencarian Customer Service.</p>
              </div>
            </div>
            <form
              className="inline-form ticket-search-form"
              onSubmit={(event) => {
                event.preventDefault();
                void searchTickets();
              }}
            >
              <input
                value={ticketSearch}
                onChange={(event) => setTicketSearch(event.target.value)}
                placeholder="ID tiket, ID pesanan, atau email"
                required={user.role === "customer_service"}
              />
              <button className="button button-dark button-small">Cari tiket</button>
            </form>
            <TicketTable
              tickets={managedTickets}
              canReplace={hasPermission("tickets:replace")}
              onReplace={replaceTicket}
            />
          </section>
        )}

        {tab === "scanner" && (
          <>
            <section className="dash-panel scanner-panel">
              <div className="panel-heading">
                <div>
                  <h2>Validasi tiket</h2>
                  <p>Gate Staff hanya dapat memindai event yang ditugaskan.</p>
                </div>
              </div>
              {user.role === "gate_staff" && (
                <label className="event-picker">
                  Event yang ditugaskan
                  <select
                    required
                    value={selectedEventId}
                    onChange={(event) => setSelectedEventId(event.target.value)}
                  >
                    <option value="">Pilih event</option>
                    {(summary?.events ?? []).map((event) => (
                      <option key={event.id} value={event.id}>
                        {event.title} · {formatDate(event.starts_at)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="scanner-content">
                <div id="ticket-scanner" className={scannerOn ? "scanner-camera active" : "scanner-camera"}>
                  {!scannerOn && (
                    <div className="scanner-placeholder">
                      <span>⌗</span>
                      <p>Kamera belum aktif</p>
                    </div>
                  )}
                </div>
                <div className="scanner-controls">
                  <label>
                    Kode tiket
                    <input
                      value={scanCode}
                      onChange={(event) => setScanCode(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void validateTicket();
                      }}
                      placeholder="Tempel / masukkan kode QR"
                    />
                  </label>
                  <button
                    className="button button-dark button-full"
                    disabled={user.role === "gate_staff" && !selectedEventId}
                    onClick={() => void validateTicket()}
                  >
                    Validasi tiket →
                  </button>
                  <button
                    className="button button-outline button-full"
                    disabled={user.role === "gate_staff" && !selectedEventId}
                    onClick={() => void toggleScanner()}
                  >
                    {scannerOn ? "Matikan kamera" : "Buka pemindai kamera"}
                  </button>
                  {scanError && <div className="notice notice-error">{scanError}</div>}
                  {scanResult && <div className="notice notice-success">{scanResult}</div>}
                  <p className="muted small">
                    Tiket hanya dapat digunakan sekali dan hanya valid pada jadwal acara.
                  </p>
                </div>
              </div>
            </section>
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Riwayat pemindaian</h2>
                  <p>Catatan check-in tersimpan beserta petugas dan event.</p>
                </div>
              </div>
              <ScanTable scans={scans} />
            </section>
          </>
        )}

        {tab === "users" && isAdmin && (
          <div className="admin-grid">
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Organisasi</h2>
                  <p>Kelompokkan pengelola dan petugas per organisasi.</p>
                </div>
              </div>
              <form className="inline-form" onSubmit={createOrganization}>
                <input
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  required
                  minLength={2}
                  placeholder="Nama organisasi baru"
                />
                <button className="button button-dark button-small">Tambah</button>
              </form>
              <div className="simple-list">
                {organizations.map((org) => (
                  <div key={org.id}>
                    <span>{org.name}</span>
                    <small>ID #{org.id}</small>
                  </div>
                ))}
                {organizations.length === 0 && <p className="muted">Belum ada organisasi.</p>}
              </div>
            </section>
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Buat akun pengelola</h2>
                  <p>Berikan akses sesuai peran dan organisasi.</p>
                </div>
              </div>
              <form className="form-stack compact-form" onSubmit={createUser}>
                <label>
                  Nama lengkap
                  <input
                    value={newUser.name}
                    onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                    required
                    minLength={2}
                  />
                </label>
                <label>
                  Email
                  <input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    required
                  />
                </label>
                <label>
                  Password sementara
                  <input
                    type="password"
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    required
                    minLength={12}
                    autoComplete="new-password"
                  />
                  <small>Minimal 12 karakter</small>
                </label>
                <label>
                  Peran
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                  >
                    {roleOptions.map((role) => (
                      <option key={role.code} value={role.code}>
                        {role.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Organisasi (opsional)
                  <select
                    value={newUser.organization_id}
                    onChange={(e) => setNewUser({ ...newUser, organization_id: e.target.value })}
                  >
                    <option value="">Tanpa organisasi</option>
                    {organizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="button button-dark">Buat akun →</button>
              </form>
            </section>
            <section className="dash-panel wide-panel">
              <div className="panel-heading">
                <div>
                  <h2>Semua akun</h2>
                  <p>Ubah role atau nonaktifkan akses akun tanpa menghapus audit trail.</p>
                </div>
              </div>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Pengguna</th>
                      <th>Role</th>
                      <th>Organisasi</th>
                      <th>Status</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((account) => (
                      <tr key={account.id}>
                        <td>
                          <strong>{account.name}</strong>
                          <small>{account.email}</small>
                        </td>
                        <td>
                          <select
                            value={account.role}
                            disabled={account.id === user.id}
                            onChange={(event) =>
                              void updateUser(account.id, { role: event.target.value as User["role"] })
                            }
                          >
                            {roleOptions.map((role) => (
                              <option key={role.code} value={role.code}>
                                {role.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          {organizations.find((org) => org.id === account.organization_id)?.name ?? "—"}
                        </td>
                        <td>
                          <span
                            className={`table-status ${account.is_active ? "status-published" : "status-cancelled"}`}
                          >
                            {account.is_active ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="table-action"
                            disabled={account.id === user.id}
                            onClick={() => void updateUser(account.id, { is_active: !account.is_active })}
                          >
                            {account.is_active ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === "promos" && hasPermission("promos:manage") && (
          <div className="admin-grid">
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Buat kode promo</h2>
                  <p>Diskon berlaku untuk subtotal tiket sebelum biaya layanan.</p>
                </div>
              </div>
              <form className="form-stack compact-form" onSubmit={createPromo}>
                <label>
                  Kode promo
                  <input
                    required
                    minLength={3}
                    maxLength={40}
                    pattern="[A-Za-z0-9_-]+"
                    value={newPromo.code}
                    onChange={(e) => setNewPromo({ ...newPromo, code: e.target.value.toUpperCase() })}
                    placeholder="MUSIKHEMAT"
                  />
                </label>
                <label>
                  Tipe diskon
                  <select
                    value={newPromo.discount_type}
                    onChange={(e) => setNewPromo({ ...newPromo, discount_type: e.target.value })}
                  >
                    <option value="percent">Persentase</option>
                    <option value="fixed">Nominal rupiah</option>
                  </select>
                </label>
                <label>
                  Nilai diskon
                  <input
                    required
                    type="number"
                    min="1"
                    max={newPromo.discount_type === "percent" ? 100 : undefined}
                    value={newPromo.discount_value}
                    onChange={(e) => setNewPromo({ ...newPromo, discount_value: e.target.value })}
                  />
                </label>
                <label>
                  Batas pemakaian (opsional)
                  <input
                    type="number"
                    min="1"
                    value={newPromo.max_uses}
                    onChange={(e) => setNewPromo({ ...newPromo, max_uses: e.target.value })}
                    placeholder="Kosong = tanpa batas"
                  />
                </label>
                <button className="button button-dark">Buat kode promo →</button>
              </form>
            </section>
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Kode promo</h2>
                  <p>Nonaktifkan promo kapan saja; pemesanan lama tetap tercatat.</p>
                </div>
              </div>
              {promos.length ? (
                <div className="promo-admin-list">
                  {promos.map((promo) => (
                    <article key={promo.id}>
                      <div>
                        <strong>{promo.code}</strong>
                        <span>
                          {promo.discount_type === "percent"
                            ? `${promo.discount_value}%`
                            : formatRupiah(promo.discount_value)}{" "}
                          diskon
                        </span>
                        <small>
                          {promo.used} terpakai{promo.max_uses ? ` dari ${promo.max_uses}` : ""}
                        </small>
                      </div>
                      <button
                        className={promo.is_active ? "table-action" : "table-action promo-disabled"}
                        onClick={() => void togglePromo(promo)}
                      >
                        {promo.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="table-empty">Belum ada kode promo.</div>
              )}
            </section>
          </div>
        )}

        {tab === "roles" && hasPermission("roles:manage") && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Role & permission</h2>
                <p>
                  Perubahan permission berlaku pada request berikutnya. Super Admin selalu mempertahankan
                  akses penuh.
                </p>
              </div>
            </div>
            <div className="role-permission-list">
              {roles
                .filter((role) => role.code !== "customer")
                .map((role) => (
                  <details key={role.code}>
                    <summary>
                      <strong>{role.name}</strong>
                      <span>{role.permissions.length} permission</span>
                    </summary>
                    <div className="permission-grid">
                      {permissionCatalog.map((permission) => (
                        <label key={permission.code}>
                          <input
                            type="checkbox"
                            checked={role.permissions.includes(permission.code)}
                            disabled={
                              role.code === "super_admin" || superOnlyPermissions.has(permission.code)
                            }
                            onChange={() => void updateRolePermissions(role, permission.code)}
                          />
                          <span>
                            <strong>{permission.code}</strong>
                            <small>{permission.description}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </details>
                ))}
            </div>
          </section>
        )}

        {tab === "assignments" && hasPermission("events:assign") && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Penugasan event</h2>
                <p>
                  Admin Event, Finance, Ticketing Staff, dan Gate Staff hanya mendapat akses pada event yang
                  ditugaskan.
                </p>
              </div>
            </div>
            <label className="event-picker">
              Pilih event
              <select value={selectedEventId} onChange={(event) => void loadAssignments(event.target.value)}>
                <option value="">Pilih event</option>
                {(summary?.events ?? []).map((event) => (
                  <option value={event.id} key={event.id}>
                    {event.title}
                  </option>
                ))}
              </select>
            </label>
            {selectedEventId && (
              <>
                <div className="assignment-editor">
                  <select
                    value={assignmentDraft.user_id}
                    onChange={(event) =>
                      setAssignmentDraft({ ...assignmentDraft, user_id: event.target.value })
                    }
                  >
                    <option value="">Pilih akun aktif</option>
                    {users
                      .filter((account) => account.is_active && account.role === assignmentDraft.role_code)
                      .map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name} · {account.email}
                        </option>
                      ))}
                  </select>
                  <select
                    value={assignmentDraft.role_code}
                    onChange={(event) =>
                      setAssignmentDraft({ ...assignmentDraft, role_code: event.target.value, user_id: "" })
                    }
                  >
                    {["event_admin", "ticketing_staff", "gate_staff"].map((role) => (
                      <option key={role} value={role}>
                        {roleOptions.find((item) => item.code === role)?.name}
                      </option>
                    ))}
                  </select>
                  <button className="button button-outline button-small" onClick={addAssignment}>
                    Tambah penugasan
                  </button>
                </div>
                <div className="assignment-list">
                  {assignments.map((assignment) => {
                    const account = users.find((item) => item.id === assignment.user_id);
                    return (
                      <article key={`${assignment.user_id}-${assignment.role_code}`}>
                        <span>
                          {account?.name ?? `Akun #${assignment.user_id}`} ·{" "}
                          {roleOptions.find((item) => item.code === assignment.role_code)?.name}
                        </span>
                        <button
                          className="table-action"
                          onClick={() =>
                            setAssignments((current) =>
                              current.filter(
                                (item) =>
                                  item.user_id !== assignment.user_id ||
                                  item.role_code !== assignment.role_code,
                              ),
                            )
                          }
                        >
                          Hapus
                        </button>
                      </article>
                    );
                  })}
                  {!assignments.length && <p className="muted small">Belum ada akun yang ditugaskan.</p>}
                </div>
                <button className="button button-dark" onClick={() => void saveAssignments()}>
                  Simpan penugasan
                </button>
              </>
            )}
          </section>
        )}

        {tab === "content" && hasPermission("content:manage") && (
          <div className="admin-grid">
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Tambah banner</h2>
                  <p>Banner aktif tampil di homepage.</p>
                </div>
              </div>
              <form className="form-stack compact-form" onSubmit={createBanner}>
                <label>
                  Judul
                  <input
                    required
                    minLength={2}
                    maxLength={180}
                    value={bannerForm.title}
                    onChange={(event) => setBannerForm({ ...bannerForm, title: event.target.value })}
                  />
                </label>
                <label>
                  Subjudul
                  <input
                    maxLength={255}
                    value={bannerForm.subtitle}
                    onChange={(event) => setBannerForm({ ...bannerForm, subtitle: event.target.value })}
                  />
                </label>
                <label>
                  URL gambar
                  <input
                    required
                    type="url"
                    value={bannerForm.image_url}
                    onChange={(event) => setBannerForm({ ...bannerForm, image_url: event.target.value })}
                  />
                </label>
                <label>
                  URL tujuan (opsional)
                  <input
                    type="url"
                    value={bannerForm.link_url}
                    onChange={(event) => setBannerForm({ ...bannerForm, link_url: event.target.value })}
                  />
                </label>
                <button className="button button-dark">Simpan banner →</button>
              </form>
            </section>
            <section className="dash-panel">
              <div className="panel-heading">
                <div>
                  <h2>Konten homepage</h2>
                  <p>Aktifkan atau nonaktifkan materi promosi.</p>
                </div>
              </div>
              <div className="promo-admin-list">
                {banners.map((banner) => (
                  <article key={banner.id}>
                    <div>
                      <strong>{banner.title}</strong>
                      <span>{banner.subtitle || banner.image_url}</span>
                    </div>
                    <button className="table-action" onClick={() => void toggleBanner(banner)}>
                      {banner.is_active ? "Nonaktifkan" : "Aktifkan"}
                    </button>
                  </article>
                ))}
                {!banners.length && <div className="table-empty">Belum ada banner.</div>}
              </div>
            </section>
          </div>
        )}

        {tab === "refunds" && (
          <div className="admin-grid">
            {hasPermission("refunds:request") && (
              <section className="dash-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Ajukan refund</h2>
                    <p>Pengajuan akan diperiksa Finance dan diproses melalui Midtrans setelah disetujui.</p>
                  </div>
                </div>
                <form className="form-stack compact-form" onSubmit={createRefund}>
                  <label>
                    ID pesanan
                    <input
                      required
                      type="number"
                      min="1"
                      value={refundForm.order_id}
                      onChange={(event) => setRefundForm({ ...refundForm, order_id: event.target.value })}
                    />
                  </label>
                  <label>
                    Alasan refund
                    <textarea
                      required
                      minLength={10}
                      maxLength={500}
                      rows={4}
                      value={refundForm.reason}
                      onChange={(event) => setRefundForm({ ...refundForm, reason: event.target.value })}
                    />
                  </label>
                  <button className="button button-dark">Kirim pengajuan</button>
                </form>
              </section>
            )}
            {hasPermission("refunds:manage") && (
              <section className="dash-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Pengajuan refund</h2>
                    <p>Refund penuh hanya dapat diajukan untuk transaksi berhasil.</p>
                  </div>
                </div>
                <div className="promo-admin-list">
                  {refunds.map((refund) => (
                    <article className="refund-item" key={refund.id}>
                      <div>
                        <strong>
                          #{refund.id} · Pesanan #{refund.order_id} · {refund.event}
                        </strong>
                        <span>
                          {refund.customer} · {formatRupiah(refund.amount)}
                        </span>
                        <small>
                          {refund.reason} · {refund.status}
                        </small>
                      </div>
                      <div className="refund-actions">
                        {refund.status === "requested" && (
                          <button
                            className="table-action"
                            onClick={() => void updateRefund(refund.id, "review")}
                          >
                            Tinjau
                          </button>
                        )}
                        {refund.status === "under_review" && (
                          <>
                            <button
                              className="table-action"
                              onClick={() => void updateRefund(refund.id, "approve")}
                            >
                              Setujui & refund
                            </button>
                            <button
                              className="table-action promo-disabled"
                              onClick={() => void updateRefund(refund.id, "reject")}
                            >
                              Tolak
                            </button>
                          </>
                        )}
                        {refund.status === "processing" && (
                          <button
                            className="table-action"
                            onClick={() => void updateRefund(refund.id, "confirm_processed")}
                          >
                            Konfirmasi selesai
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                  {!refunds.length && <div className="table-empty">Belum ada pengajuan refund.</div>}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === "support" && hasPermission("support:manage") && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Support tickets</h2>
                <p>Kelola komplain dan tindak lanjut pembayaran/tiket.</p>
              </div>
            </div>
            <div className="support-admin-list">
              {supportTickets.map((ticket) => (
                <article key={ticket.id}>
                  <div>
                    <strong>
                      #{ticket.id} · {ticket.subject}
                    </strong>
                    <span>
                      {ticket.customer} · {ticket.customer_email}
                      {ticket.order_id ? ` · Pesanan #${ticket.order_id}` : ""}
                    </span>
                    <p>{ticket.initial_message}</p>
                    <small>Status: {ticket.status}</small>
                  </div>
                  <div className="support-reply">
                    <textarea
                      aria-label={`Balasan untuk ${ticket.subject}`}
                      rows={2}
                      value={supportReply[ticket.id] ?? ""}
                      onChange={(event) =>
                        setSupportReply((current) => ({ ...current, [ticket.id]: event.target.value }))
                      }
                      placeholder="Tulis balasan ke pelanggan..."
                    />
                    <button
                      className="button button-dark button-small"
                      onClick={() => void updateSupport(ticket)}
                    >
                      Kirim balasan
                    </button>
                  </div>
                </article>
              ))}
              {!supportTickets.length && <div className="table-empty">Tidak ada support ticket.</div>}
            </div>
          </section>
        )}

        {tab === "audit" && hasPermission("audit:read") && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Audit log</h2>
                <p>Jejak tindakan akun pengelola.</p>
              </div>
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Waktu</th>
                    <th>Aktor</th>
                    <th>Tindakan</th>
                    <th>Objek</th>
                    <th>Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDate(log.created_at)}</td>
                      <td>{log.actor_name ?? "Sistem"}</td>
                      <td>{log.action}</td>
                      <td>
                        {log.entity_type} #{log.entity_id}
                      </td>
                      <td>
                        <code>
                          {typeof log.details === "string" ? log.details : JSON.stringify(log.details)}
                        </code>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "payment" && hasPermission("payment:manage") && paymentConfig && (
          <section className="dash-panel">
            <div className="panel-heading">
              <div>
                <h2>Payment gateway Midtrans</h2>
                <p>Server Key tidak ditampilkan dan tetap disimpan sebagai environment variable.</p>
              </div>
            </div>
            <div className="payment-config-grid">
              <article>
                <span>Environment</span>
                <strong>{paymentConfig.environment}</strong>
              </article>
              <article>
                <span>Server Key</span>
                <strong>{paymentConfig.server_key_configured ? "Terkonfigurasi" : "Belum diatur"}</strong>
              </article>
              <article>
                <span>Client Key</span>
                <strong>{paymentConfig.client_key_configured ? "Terkonfigurasi" : "Belum diatur"}</strong>
              </article>
              <article>
                <span>Status pembayaran</span>
                <strong>{paymentConfig.is_enabled ? "Aktif" : "Nonaktif"}</strong>
              </article>
            </div>
            <button
              className={`button ${paymentConfig.is_enabled ? "button-outline" : "button-dark"}`}
              onClick={() => void togglePaymentGateway()}
            >
              {paymentConfig.is_enabled ? "Nonaktifkan pembayaran" : "Aktifkan pembayaran"}
            </button>
          </section>
        )}
      </section>
    </main>
  );
}

function EventTable({
  events,
  onStatus,
  onEdit,
  canManage,
  canPublish,
}: {
  events: Summary["events"];
  onStatus: (id: number, status: string) => void;
  onEdit: (id: number) => void;
  canManage: boolean;
  canPublish: boolean;
}) {
  if (!events.length) return <div className="table-empty">Belum ada konser untuk ditampilkan.</div>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Konser</th>
            <th>Tanggal</th>
            <th>Tiket terjual</th>
            <th>Status</th>
            {canManage && <th>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id}>
              <td>
                <strong>{event.title}</strong>
                <small>
                  {event.city} · {formatRupiah(event.price)}
                </small>
              </td>
              <td>{formatDate(event.starts_at)}</td>
              <td>
                {event.sold} / {event.capacity}
              </td>
              <td>
                <span className={`table-status status-${event.status}`}>
                  {event.status === "published"
                    ? "Publik"
                    : event.status === "pending_review"
                      ? "Menunggu persetujuan"
                      : event.status === "draft"
                        ? "Draft"
                        : "Batal"}
                </span>
              </td>
              {canManage && (
                <td>
                  {event.status !== "cancelled" && (
                    <button className="table-action" onClick={() => onEdit(event.id)}>
                      Edit
                    </button>
                  )}
                  {event.status === "published" ? (
                    <button className="table-action" onClick={() => onStatus(event.id, "cancelled")}>
                      Batalkan
                    </button>
                  ) : event.status !== "cancelled" && canPublish ? (
                    <button className="table-action" onClick={() => onStatus(event.id, "published")}>
                      Setujui & publikasikan
                    </button>
                  ) : event.status === "draft" && canManage ? (
                    <button className="table-action" onClick={() => onStatus(event.id, "pending_review")}>
                      Ajukan persetujuan
                    </button>
                  ) : event.status === "pending_review" ? (
                    "Menunggu persetujuan"
                  ) : (
                    "—"
                  )}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrderTable({ orders }: { orders: Summary["orders"] }) {
  if (!orders.length) return <div className="table-empty">Belum ada pesanan untuk ditampilkan.</div>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Pelanggan</th>
            <th>Konser</th>
            <th>Tanggal</th>
            <th>Jumlah</th>
            <th>Total</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td>
                <strong>{order.customer}</strong>
                <small>Pesanan #{order.id}</small>
              </td>
              <td>{order.event}</td>
              <td>{formatDate(order.created_at)}</td>
              <td>{order.quantity}</td>
              <td>{formatRupiah(order.total_amount)}</td>
              <td>
                <span className={`table-status status-${order.status}`}>
                  {order.status === "paid"
                    ? "Berhasil"
                    : order.status === "pending"
                      ? "Menunggu"
                      : order.status === "expired"
                        ? "Kedaluwarsa"
                        : "Batal"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransactionTable({ transactions }: { transactions: Transaction[] }) {
  if (!transactions.length) return <div className="table-empty">Belum ada pesanan untuk ditampilkan.</div>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Pesanan</th>
            <th>Pelanggan</th>
            <th>Konser</th>
            <th>Status</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((transaction) => (
            <tr key={transaction.id}>
              <td>
                <strong>#{transaction.id}</strong>
                <small>
                  {formatDate(transaction.created_at)} · {transaction.payment_type || "Belum dibayar"}
                </small>
              </td>
              <td>
                {transaction.customer}
                <small>{transaction.email}</small>
              </td>
              <td>{transaction.event}</td>
              <td>
                <span className={`table-status status-${transaction.status}`}>{transaction.status}</span>
              </td>
              <td>{formatRupiah(transaction.total_amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TicketTable({
  tickets,
  canReplace,
  onReplace,
}: {
  tickets: ManagedTicket[];
  canReplace: boolean;
  onReplace: (id: number) => void;
}) {
  if (!tickets.length) return <div className="table-empty">Tidak ada tiket yang cocok.</div>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Tiket</th>
            <th>Pelanggan</th>
            <th>Event</th>
            <th>Status tiket</th>
            <th>Status pesanan</th>
            {canReplace && <th>Aksi</th>}
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td>
                <strong>
                  #{ticket.id} · {ticket.ticket_type}
                </strong>
                <small>Pesanan #{ticket.order_id}</small>
              </td>
              <td>
                {ticket.customer}
                <small>{ticket.customer_email}</small>
              </td>
              <td>
                {ticket.event}
                <small>{formatDate(ticket.starts_at)}</small>
              </td>
              <td>
                <span className={`table-status status-${ticket.status}`}>{ticket.status}</span>
              </td>
              <td>
                <span className={`table-status status-${ticket.order_status}`}>{ticket.order_status}</span>
              </td>
              {canReplace && (
                <td>
                  <button
                    className="table-action"
                    disabled={ticket.status !== "valid"}
                    onClick={() => onReplace(ticket.id)}
                  >
                    Ganti tiket
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ScanTable({ scans }: { scans: Scan[] }) {
  if (!scans.length) return <div className="table-empty">Belum ada riwayat scan.</div>;
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Event</th>
            <th>Kategori tiket</th>
            <th>Petugas</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {scans.map((scan) => (
            <tr key={scan.id}>
              <td>{formatDate(scan.checked_in_at)}</td>
              <td>{scan.event}</td>
              <td>{scan.ticket_type}</td>
              <td>{scan.scanned_by ?? "Petugas tidak tercatat"}</td>
              <td>
                <span className={`table-status status-${scan.status}`}>{scan.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
