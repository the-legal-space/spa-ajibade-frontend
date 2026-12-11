import { CalendarDays, ExternalLink, FileText, MapPin } from "lucide-react";
import type { InsightDetail } from "@/lib/api/schemas";
import { formatLagos } from "@/lib/utils";
import { Media } from "@/components/ui/media";
import { buttonClass } from "@/components/ui/button";

/**
 * The blocks a post's type adds (A7): event details, the publication it appeared in, a newsletter's issue
 * and contents. Whether an event is past is the API's call (`isPast`), never worked out here.
 */
export function PostTypeDetails({ insight }: { insight: InsightDetail }) {
  const { event, publication, newsletter } = insight;
  const blocks = [];

  if (event && (event.startsAt || event.venue)) {
    const date = formatLagos(event.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const start = formatLagos(event.startsAt, { hour: "numeric", minute: "2-digit" });
    const end = formatLagos(event.endsAt, { hour: "numeric", minute: "2-digit" });
    blocks.push(
      <div key="event" className="rounded-xl bg-mist p-5 md:p-6">
        <ul className="flex flex-col gap-2 text-[15px] leading-7 text-ink">
          {date ? (
            <li className="flex gap-2">
              <CalendarDays className="mt-1 size-4 shrink-0" aria-hidden />
              <span>
                {date}
                {start ? `, ${start}${end ? ` to ${end}` : ""} (Lagos time)` : ""}
              </span>
            </li>
          ) : null}
          {event.venue ? (
            <li className="flex gap-2">
              <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
              <span>{event.venue}</span>
            </li>
          ) : null}
        </ul>
        {event.isPast ? (
          <p className="mt-4 text-sm text-stone">This event has taken place.</p>
        ) : event.registrationUrl ? (
          <a href={event.registrationUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("dark", "mt-4")}>
            Register <ExternalLink className="size-4" aria-hidden />
          </a>
        ) : null}
      </div>,
    );
  }

  if (publication && (publication.publisher || publication.url || publication.document)) {
    blocks.push(
      <div key="publication" className="rounded-xl bg-mist p-5 md:p-6 text-[15px] leading-7">
        {publication.publisher ? (
          <p>
            Published in <span className="font-medium">{publication.publisher}</span>
          </p>
        ) : null}
        <div className="mt-3 flex flex-col gap-3 md:flex-row md:flex-wrap">
          {publication.url ? (
            <a href={publication.url} target="_blank" rel="noopener noreferrer" className={buttonClass("dark")}>
              Read the publication <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}
          {publication.document ? (
            <a href={publication.document.url} target="_blank" rel="noopener noreferrer" className={buttonClass("outline")}>
              <FileText className="size-4" aria-hidden /> {publication.document.title} (PDF)
            </a>
          ) : null}
        </div>
      </div>,
    );
  }

  if (newsletter && (newsletter.issue || newsletter.contents.length > 0)) {
    blocks.push(
      <div key="newsletter" className="rounded-xl bg-mist p-5 md:p-6 text-[15px] leading-7">
        {newsletter.issue ? <p className="font-medium">{newsletter.issue}</p> : null}
        {newsletter.contents.length > 0 ? (
          <>
            <p className="mt-2 text-sm text-stone">In this issue</p>
            <ul className="mt-1 list-disc pl-5">
              {newsletter.contents.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </>
        ) : null}
      </div>,
    );
  }

  if (blocks.length === 0) return null;
  return <div className="mt-8 flex flex-col gap-4">{blocks}</div>;
}

/** A gallery post's photos and clips (A7: gallery posts use `gallery`). */
export function PostGallery({ insight }: { insight: InsightDetail }) {
  const items = insight.gallery ?? [];
  if (items.length === 0) return null;
  return (
    <ul className="mt-8 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
      {items.map((item, i) => (
        <li key={i} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-mist">
          {item.type === "image" ? (
            <Media image={item.image} sizes="(min-width:768px) 33vw, 50vw" className="absolute inset-0" />
          ) : (
            <video
              src={item.video.url}
              poster={item.video.posterUrl ?? undefined}
              controls
              preload="none"
              aria-label={item.video.alt}
              className="absolute inset-0 size-full object-cover"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
