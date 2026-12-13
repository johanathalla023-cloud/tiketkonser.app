"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { EventCard } from "@/components/EventCard";
import { api, type EventItem } from "@/lib/api";

type Filters = { search: string; city: string; category: string; dateFrom: string; dateTo: string; sort: string };
type Listing = { events: EventItem[]; pagination: { page: number; pages: number; total: number; limit: number } };
const initialFilters: Filters = { search: "", city: "", category: "", dateFrom: "", dateTo: "", sort: "date" };

export default function ConcertListingPage() {
  const router = useRouter();
  const [filters, setFilters] = useState(initialFilters);
  const [categories, setCategories] = useState<string[]>([]);
  const [listing, setListing] = useState<Listing | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFilters({
      ...initialFilters,
      search: params.get("search") ?? "",
      category: params.get("category") ?? "",
    });
    api<{ categories: string[] }>("/events/categories").then((data) => setCategories(data.categories)).catch(() => undefined);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams({ ...filters, page: String(page), limit: "12" });
    setLoading(true);
    api<Listing>(`/events?${params.toString()}`)
      .then((data) => { setListing(data); setError(""); })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [filters, page]);

  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    setPage(1);
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function clearFilters() {
    setFilters(initialFilters);
    setPage(1);
    router.replace("/konser");
  }

  return (
    <main className="listing-page">
      <section className="listing-hero">
        <div className="eyebrow"><span className="live-dot" /> KALENDER PANGGUNG</div>
        <h1>Semua konser,<br /><span>satu tempat.</span></h1>
        <p>Temukan pertunjukan berikutnya yang ingin kamu kenang.</p>
        <form className="listing-search" onSubmit={(event) => event.preventDefault()}>
          <Search size={18} />
          <input value={filters.search} onChange={(event) => update("search", event.target.value)} placeholder="Cari artis, konser, atau kota" />
          <span>{listing?.pagination.total ?? 0} acara</span>
        </form>
      </section>
      <section className="listing-content">
        <div className="listing-toolbar">
          <div className="filter-title"><SlidersHorizontal size={17} /><strong>Filter konser</strong></div>
          <button className="text-button" onClick={clearFilters}>Hapus filter</button>
        </div>
        <div className="listing-filters">
          <label>Kota
            <select value={filters.city} onChange={(event) => update("city", event.target.value)}>
              <option value="">Semua kota</option>
              <option>Jakarta</option><option>Bandung</option><option>Bali</option><option>Surabaya</option><option>Yogyakarta</option>
            </select>
          </label>
          <label>Kategori
            <select value={filters.category} onChange={(event) => update("category", event.target.value)}>
              <option value="">Semua kategori</option>{categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label>Dari tanggal<input type="date" value={filters.dateFrom} onChange={(event) => update("dateFrom", event.target.value)} /></label>
          <label>Sampai tanggal<input type="date" value={filters.dateTo} min={filters.dateFrom || undefined} onChange={(event) => update("dateTo", event.target.value)} /></label>
          <label>Urutkan
            <select value={filters.sort} onChange={(event) => update("sort", event.target.value)}>
              <option value="date">Tanggal terdekat</option><option value="popular">Paling populer</option><option value="price_asc">Harga terendah</option><option value="price_desc">Harga tertinggi</option>
            </select>
          </label>
        </div>
        {error && <div className="notice notice-error">{error}</div>}
        {loading ? <div className="empty-state">Memuat daftar konser...</div> : listing?.events.length ? (
          <>
            <div className="listing-results"><span>Menampilkan {listing.events.length} dari {listing.pagination.total} konser</span><span>Halaman {page} dari {Math.max(1, listing.pagination.pages)}</span></div>
            <div className="event-grid">{listing.events.map((event, index) => <EventCard key={event.id} event={event} index={index} />)}</div>
            {listing.pagination.pages > 1 && <nav className="pagination" aria-label="Pagination">
              <button disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ChevronLeft size={17} /> Sebelumnya</button>
              {Array.from({ length: Math.min(5, listing.pagination.pages) }, (_, index) => {
                const pageNumber = Math.max(1, Math.min(page - 2, listing.pagination.pages - 4)) + index;
                return <button key={pageNumber} className={page === pageNumber ? "active" : ""} onClick={() => setPage(pageNumber)}>{pageNumber}</button>;
              })}
              <button disabled={page >= listing.pagination.pages} onClick={() => setPage((current) => current + 1)}>Berikutnya <ChevronRight size={17} /></button>
            </nav>}
          </>
        ) : <div className="empty-state"><span>◌</span><h3>Belum ada konser yang cocok</h3><p>Coba ubah kata pencarian atau filter tanggal, kota, dan kategori.</p><Link className="button button-dark" href="/">Kembali ke beranda</Link></div>}
      </section>
    </main>
  );
}
