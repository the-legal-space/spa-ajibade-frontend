import { CalendarDays, Clock, MapPin, Shirt } from "lucide-react";
import type { LibrarySection as Block } from "@/lib/api/schemas";
import { cleanHtml } from "@/lib/sanitize";
import { cn, formatLagos } from "@/lib/utils";
import { Heading, Section } from "@/components/ui/primitives";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { PageHero } from "@/components/sections/page-hero";
import { VideoEmbed } from "@/components/sections/video-embed";
import { FaqAccordion } from "@/components/sections/faq-accordion";
import { Reveal } from "@/components/ui/reveal";

/**
 * One component per library section type (A1). Editors place these on fixed pages (after a named
 * section) and build whole custom pages from them (A11). Every field the editor can leave empty is
 * skipped rather than shown as a gap.
 */
export function LibrarySection({ section, first = false }: { section: Block; first?: boolean }) {
  switch (section.type) {
    case "hero":
      return first ? (
        <PageHero
          hero={{
            title: section.title,
            subtitle: section.text,
            image: section.image,
            primaryCta: section.primaryButton,
            secondaryCta: section.secondaryButton,
          }}
        />
      ) : (
        <InlineHero section={section} />
      );
    case "text":
      return (
        <Section tone="white">
          <div className="max-w-3xl">
            {section.heading ? <Heading>{section.heading}</Heading> : null}
            <Prose html={section.body} className={section.heading ? "mt-4" : undefined} />
          </div>
        </Section>
      );
    case "imageText":
      return (
        <Section tone="white">
          <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
            <Reveal className={cn("relative aspect-[4/3] overflow-hidden rounded-[5px]", section.imageSide === "right" && "md:order-2")}>
              <Media image={section.image} sizes="(min-width:768px) 50vw, 100vw" className="absolute inset-0" />
            </Reveal>
            <div>
              {section.heading ? <Heading>{section.heading}</Heading> : null}
              <Prose html={section.body} className={section.heading ? "mt-4" : undefined} />
            </div>
          </div>
        </Section>
      );
    case "eventDetails":
      return <EventDetails section={section} />;
    case "agenda":
      if (section.items.length === 0) return null;
      return (
        <Section tone="mist">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          <ol className="mt-6 divide-y divide-ink/10 border-y border-ink/10">
            {section.items.map((item, i) => (
              <li key={i} className="grid gap-1 py-4 md:grid-cols-[160px_1fr] md:gap-8">
                <span className="text-sm font-medium text-stone">{item.time}</span>
                <div>
                  <p className="text-lg text-ink">{item.title}</p>
                  {item.text ? <p className="mt-1 text-sm leading-6 text-stone">{item.text}</p> : null}
                </div>
              </li>
            ))}
          </ol>
        </Section>
      );
    case "speakers":
      if (section.speakers.length === 0) return null;
      return (
        <Section tone="white">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {section.speakers.map((s, i) => {
              const name = s.person?.displayName ?? s.name ?? "";
              const role = s.role ?? s.person?.roleLabel ?? null;
              const photo = s.photo ?? s.person?.photo ?? null;
              return (
                <li key={i} className="flex flex-col gap-3">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[5px] bg-mist">
                    <Media image={photo} placeholder="portrait" name={name} sizes="(min-width:1024px) 25vw, 50vw" className="absolute inset-0" />
                  </div>
                  <div>
                    {s.person ? (
                      <a href={`/people/${s.person.slug}`} className="text-lg text-ink hover:underline">
                        {name}
                      </a>
                    ) : (
                      <p className="text-lg text-ink">{name}</p>
                    )}
                    {role ? <p className="text-sm text-stone">{role}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      );
    case "gallery":
      if (section.items.length === 0) return null;
      return (
        <Section tone="white">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          {section.text ? <p className="mt-3 max-w-3xl text-base leading-7 text-stone">{section.text}</p> : null}
          <ul className="mt-6 grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4">
            {section.items.map((item, i) => (
              <li key={i} className="relative aspect-[4/3] overflow-hidden rounded-[5px] bg-mist">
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
        </Section>
      );
    case "video": {
      const url = section.videoUrl ?? section.video?.url;
      if (!url) return null;
      const title = section.title ?? "Video";
      return (
        <Section tone="mist">
          {section.title ? <Heading>{section.title}</Heading> : null}
          {section.text ? <p className="mt-3 max-w-3xl text-base leading-7 text-stone">{section.text}</p> : null}
          <div className="mt-6">
            <VideoEmbed url={url} title={title} poster={section.poster} />
          </div>
        </Section>
      );
    }
    case "faqs":
      if (section.faqs.length === 0) return null;
      return (
        <Section tone="white">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          <div className="mt-6">
            <FaqAccordion items={section.faqs.map((f) => ({ id: f.id, question: f.question, answerHtml: cleanHtml(f.answer) }))} />
          </div>
        </Section>
      );
    case "cta":
      return (
        <Section tone="black">
          <div className="flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between md:gap-10">
            <div className="max-w-3xl">
              <Heading className="text-[#f2f1f0]">{section.title}</Heading>
              {section.text ? <p className="mt-3 text-base leading-7 text-mist md:text-lg">{section.text}</p> : null}
            </div>
            {section.button ? <SmartLink link={section.button} className={buttonClass("light")} /> : null}
          </div>
        </Section>
      );
    case "logos":
      if (section.logos.length === 0) return null;
      return (
        <Section tone="white">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          <ul className="mt-6 grid grid-cols-2 items-center gap-6 sm:grid-cols-3 lg:grid-cols-6">
            {section.logos.map((logo, i) => {
              const img = (
                <span className="relative block h-16">
                  {logo.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- logos keep their own proportions
                    <img src={logo.image.url} alt={logo.image.alt || logo.name || ""} className="size-full object-contain" loading="lazy" />
                  ) : (
                    <span className="grid size-full place-items-center text-sm text-stone">{logo.name}</span>
                  )}
                </span>
              );
              return (
                <li key={i}>
                  {logo.url ? (
                    <a href={logo.url} target="_blank" rel="noopener noreferrer" aria-label={logo.name ?? undefined} className="block opacity-80 transition hover:opacity-100">
                      {img}
                    </a>
                  ) : (
                    img
                  )}
                </li>
              );
            })}
          </ul>
        </Section>
      );
    case "form":
      // A placeholder in the API for now (sign-up / RSVP forms are not built yet): show its heading and text only.
      if (!section.heading && !section.text) return null;
      return (
        <Section tone="mist">
          {section.heading ? <Heading>{section.heading}</Heading> : null}
          {section.text ? <p className="mt-3 max-w-3xl text-base leading-7 text-stone">{section.text}</p> : null}
        </Section>
      );
    default:
      return null;
  }
}

function Prose({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn("prose-cms space-y-4 text-base leading-7 text-ink md:text-lg md:leading-8 [&_a]:underline [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5", className)}
      dangerouslySetInnerHTML={{ __html: cleanHtml(html) }}
    />
  );
}

function InlineHero({ section }: { section: Extract<Block, { type: "hero" }> }) {
  return (
    <section data-header-theme="dark" className="relative overflow-hidden bg-ink py-16 text-white md:py-24">
      {section.image ? (
        <>
          <Media image={section.image} sizes="100vw" className="absolute inset-0" />
          <div className="absolute inset-0 bg-black/60" aria-hidden />
        </>
      ) : null}
      <div className="container-site relative max-w-[776px] max-md:px-4 md:mx-0">
        <Heading size="display">{section.title}</Heading>
        {section.text ? <p className="mt-4 text-base leading-7 text-mist md:text-xl md:leading-9">{section.text}</p> : null}
        {section.primaryButton || section.secondaryButton ? (
          <div className="mt-6 flex flex-col gap-3 md:flex-row">
            {section.primaryButton ? <SmartLink link={section.primaryButton} className={buttonClass("light")} /> : null}
            {section.secondaryButton ? <SmartLink link={section.secondaryButton} className={buttonClass("ghostDark")} /> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

function EventDetails({ section }: { section: Extract<Block, { type: "eventDetails" }> }) {
  const date = formatLagos(section.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const start = formatLagos(section.startsAt, { hour: "numeric", minute: "2-digit" });
  const end = formatLagos(section.endsAt, { hour: "numeric", minute: "2-digit" });
  const rows = [
    date ? { icon: CalendarDays, label: "Date", value: date } : null,
    start ? { icon: Clock, label: "Time", value: end ? `${start} to ${end} (Lagos time)` : `${start} (Lagos time)` } : null,
    section.venue ? { icon: MapPin, label: "Venue", value: section.venue } : null,
    section.dressCode ? { icon: Shirt, label: "Dress code", value: section.dressCode } : null,
  ].filter((r): r is NonNullable<typeof r> => r !== null);
  if (rows.length === 0 && !section.button) return null;
  return (
    <Section tone="mist">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex gap-3 rounded-[8px] bg-white p-5">
            <Icon className="mt-0.5 size-5 shrink-0" strokeWidth={1.5} aria-hidden />
            <div>
              <dt className="text-sm text-stone">{label}</dt>
              <dd className="mt-1 text-base text-ink">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
      {section.button ? <SmartLink link={section.button} className={buttonClass("dark", "mt-6")} /> : null}
    </Section>
  );
}
