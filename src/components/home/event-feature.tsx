import type { EventFeature, InsightCard } from "@/lib/api/schemas";
import { formatLagos } from "@/lib/utils";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { Heading } from "@/components/ui/primitives";
import { Reveal } from "@/components/ui/reveal";

/**
 * The home page's event card (A2): a flyer with a label, title, caption and button. The API sends it only
 * while it should show (it hides itself after the event's date), so its presence is the only check.
 */
export function EventFeatureCard({ feature }: { feature: EventFeature }) {
  return (
    <section className="bg-white py-8 text-ink md:py-[68px]" aria-labelledby="event-feature-heading">
      <div className="container-site">
        <Reveal className="grid overflow-hidden rounded-[12px] bg-ink text-white md:grid-cols-[2fr_3fr]">
          {feature.flyer ? (
            <div className="relative aspect-[4/5] bg-ink-800 md:aspect-auto md:min-h-[360px]">
              <Media image={feature.flyer} sizes="(min-width:768px) 40vw, 100vw" className="absolute inset-0 object-contain" placeholder="dark" />
            </div>
          ) : null}
          <div className="flex flex-col justify-center gap-3 p-6 md:p-12">
            {feature.label ? <p className="text-sm text-white/70">{feature.label}</p> : null}
            <Heading className="text-[#f2f1f0]">
              <span id="event-feature-heading">{feature.title}</span>
            </Heading>
            {feature.caption ? <p className="text-base leading-7 text-mist md:text-lg md:leading-8">{feature.caption}</p> : null}
            {feature.cta ? <SmartLink link={feature.cta} className={buttonClass("light", "mt-3 self-start")} /> : null}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/** The same card for an event post (`upcomingEvent`): its cover, title, date and venue, linking to the post. */
export function fromEventPost(post: InsightCard): EventFeature {
  const date = formatLagos(post.event?.startsAt, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = formatLagos(post.event?.startsAt, { hour: "2-digit", minute: "2-digit" });
  return {
    flyer: post.coverImage,
    label: "Upcoming event",
    title: post.title,
    caption: [date && `${date}, ${time} (Lagos time)`, post.event?.venue].filter(Boolean).join(" · ") || post.excerpt,
    cta: { label: "View event", href: `/insights/${post.slug}`, kind: "internal" },
  };
}
