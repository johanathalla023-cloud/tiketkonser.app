"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Search, ArrowRight, Music2 } from "lucide-react";
import { EventCard } from "@/components/EventCard";
import { api, type EventItem } from "@/lib/api";

type HomeEvents = {
  featured: EventItem[];
  upcoming: EventItem[];
  popular: EventItem[];
  categories: Array<{ category: string; event_count: number }>;
  banners: Array<{
    id: number;
    title: string;
    subtitle: string | null;
    image_url: string;
    link_url: string | null;
  }>;
};

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<HomeEvents | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api<HomeEvents>("/events/home")
      .then(setData)
      .catch((err: Error) => setError(err.message));
  }, []);

  function searchConcert(event: React.FormEvent) {
    event.preventDefault();
    router.push(`/konser?search=${encodeURIComponent(search.trim())}`);
  }

  return (
    <main>
      <section className="hero">
        <div className="hero-noise" />
        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
        >
          <div className="eyebrow">
            <span className="live-dot" /> PANGGUNG BERIKUTNYA MENUNGGUMU
          </div>
          <h1>
            Musik yang kamu suka.
            <br />
            <span>Momen yang tak terlupa.</span>
          </h1>
          <p>Temukan konser, amankan tiket, dan nikmati setiap detiknya.</p>
          <form className="hero-search" onSubmit={searchConcert}>
            <Search size={18} aria-hidden="true" />
            <input
              aria-label="Cari konser"
              placeholder="Cari artis, konser, atau kota"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button type="submit" className="button button-accent">
              Cari konser <ArrowRight size={16} />
            </button>
          </form>
        </motion.div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-ring ring-one" />
          <div className="hero-ring ring-two" />
          <div className="hero-ticket">
            <span>LIVE · 2026</span>
            <strong>
              YOUR
              <br />
              NIGHT.
            </strong>
            <i>✳</i>
            <small>JAKARTA · BANDUNG · BALI</small>
          </div>
          <div className="hero-chip">✦ &nbsp; THIS IS YOUR SCENE</div>
        </div>
        <div className="hero-bottom">
          <span>01 — TEMUKAN</span>
          <span>02 — PESAN</span>
          <span>03 — RASAKAN</span>
        </div>
      </section>

      <section className="search-wrap home-sections" id="konser">
        {error && <div className="notice notice-error">{error}</div>}
        {!!data?.banners.length && (
          <section className="homepage-banners" aria-label="Promosi pilihan">
            {data.banners.map((banner) => (
              <a
                className="homepage-banner"
                href={banner.link_url || "/konser"}
                key={banner.id}
              >
                <Image src={banner.image_url} alt="" fill unoptimized sizes="(max-width: 720px) 100vw, 50vw" />
                <span>{banner.title}</span>
                {banner.subtitle && <small>{banner.subtitle}</small>}
              </a>
            ))}
          </section>
        )}
        <section className="category-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow eyebrow-dark">PILIH SUASANANYA</span>
              <h2>
                Jelajahi kategori<span className="brand-dot">.</span>
              </h2>
            </div>
            <Link href="/konser" className="text-button">
              Semua konser <ArrowRight size={15} />
            </Link>
          </div>
          <div className="category-list">
            {(data?.categories ?? []).map(({ category, event_count }) => (
              <Link
                className="category-chip"
                key={category}
                href={`/konser?category=${encodeURIComponent(category)}`}
              >
                <Music2 size={16} />
                <span>{category}</span>
                <small>{event_count} acara</small>
              </Link>
            ))}
            {!data?.categories.length &&
              ["Pop", "Rock", "Festival", "Jazz"].map((category) => (
                <Link className="category-chip" key={category} href={`/konser?category=${category}`}>
                  <Music2 size={16} />
                  <span>{category}</span>
                  <small>Jelajahi</small>
                </Link>
              ))}
          </div>
        </section>

        <EventSection
          eyebrow="PILIHAN KURATOR"
          title="Featured concerts"
          events={data?.featured ?? []}
          emptyText="Konser pilihan akan muncul di sini."
        />
        <EventSection
          eyebrow="SEGERA HADIR"
          title="Upcoming concerts"
          events={data?.upcoming ?? []}
          emptyText="Belum ada konser mendatang. Kunjungi lagi nanti."
        />
        <EventSection
          eyebrow="PALING DINANTI"
          title="Popular events"
          events={data?.popular ?? []}
          emptyText="Konser populer akan muncul saat tiket mulai terjual."
        />
        <div className="trust-strip">
          <span>✓ Pembayaran aman</span>
          <span>✓ E-ticket QR</span>
          <span>✓ Dukungan pelanggan</span>
          <Link href="/konser">Jelajahi semua konser ↗</Link>
        </div>
      </section>
      <section className="bottom-cta">
        <div>
          <span className="eyebrow">KAMU PUNYA PANGGUNG?</span>
          <h2>
            Jadikan konsermu
            <br />
            pengalaman yang istimewa.
          </h2>
        </div>
        <Link className="button button-accent" href="/login">
          Kelola acara ↗
        </Link>
      </section>
      <footer className="footer">
        <Link href="/" className="brand">
          <span className="brand-mark">K</span>
          <span>
            konserku<span className="brand-dot">.</span>
          </span>
        </Link>
        <span>© {new Date().getFullYear()} Konserku. Dibuat untuk momen live.</span>
        <Link href="/bantuan">Pusat bantuan ↗</Link>
      </footer>
    </main>
  );
}

function EventSection({
  eyebrow,
  title,
  events,
  emptyText,
}: {
  eyebrow: string;
  title: string;
  events: EventItem[];
  emptyText: string;
}) {
  return (
    <section className="home-event-section">
      <div className="section-heading">
        <div>
          <span className="eyebrow eyebrow-dark">{eyebrow}</span>
          <h2>
            {title}
            <span className="brand-dot">.</span>
          </h2>
        </div>
        <Link href="/konser" className="text-button">
          Lihat semua <ArrowRight size={15} />
        </Link>
      </div>
      {events.length ? (
        <div className="event-grid">
          {events.map((event, index) => (
            <EventCard key={event.id} event={event} index={index} />
          ))}
        </div>
      ) : (
        <p className="section-empty">{emptyText}</p>
      )}
    </section>
  );
}
