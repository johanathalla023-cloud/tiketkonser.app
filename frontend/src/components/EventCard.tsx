import Link from "next/link";
import { formatDate, formatRupiah, type EventItem } from "@/lib/api";

const palettes = ["poster-violet", "poster-orange", "poster-blue", "poster-green"];

export function EventCard({ event, index = 0 }: { event: EventItem; index?: number }) {
  const date = new Date(event.starts_at);
  const background = event.image_url
    ? {
        backgroundImage: `linear-gradient(180deg,rgba(8,10,20,.02),rgba(8,10,20,.44)),url("${event.image_url}")`,
      }
    : undefined;
  return (
    <Link href={`/konser/${event.slug}`} className="event-card">
      <div className={`event-poster ${palettes[index % palettes.length]}`} style={background}>
        {!event.image_url && (
          <>
            <span className="poster-label">{event.city}</span>
            <span className="poster-name">{event.title}</span>
            <span className="poster-date">
              {date.toLocaleDateString("id-ID", { month: "short", year: "numeric" })}
            </span>
            <span className="poster-orb" />
          </>
        )}
        <span className="poster-date-badge">
          {date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}
        </span>
      </div>
      <div className="event-card-body">
        <div className="event-meta">
          <span>{event.category || event.city}</span>
          <span>{event.available} tiket tersisa</span>
        </div>
        <h3>{event.title}</h3>
        {event.artist_name && <p className="event-artist">{event.artist_name}</p>}
        <p>
          {event.venue} · {formatDate(event.starts_at).split(" pukul")[0]}
        </p>
        <div className="event-price">
          {formatRupiah(event.price)}
          <span> / tiket</span>
        </div>
      </div>
    </Link>
  );
}
