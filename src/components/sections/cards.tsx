"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Play } from "lucide-react";
import { motion } from "motion/react";
import type {
  InsightCard as Insight,
  PersonSummary,
  PracticeAreaCard as PracticeArea,
} from "@/lib/api/schemas";
import { cn, formatMonthYear } from "@/lib/utils";
import { Media } from "@/components/ui/media";
import { AuthorAvatar, authorView } from "@/components/ui/author";
import { Chip } from "@/components/ui/primitives";
import { SocialIcon } from "@/components/ui/social-icons";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { INTERACTION, TRANSITIONS } from "@/lib/motion";
import { getInsightChipHref } from "@/lib/insight-links";
import {
  insightCardCover,
  personPhoto,
  practiceImage,
} from "@/lib/figma-assets";

const MotionLink = motion.create(Link);

export function PracticeAreaCard({
  area,
  headingLevel = "h3",
}: {
  area: PracticeArea;
  headingLevel?: "h2" | "h3";
}) {
  const H = headingLevel;
  return (
    <motion.article
      whileHover={INTERACTION.card.whileHover}
      whileTap={INTERACTION.card.whileTap}
      transition={TRANSITIONS.hover}
      className="group flex h-full flex-col rounded-(--radius-card) bg-white p-3.5 transition-shadow duration-300 hover:shadow-md"
    >
      <div className="aspect-331/240 overflow-hidden rounded-xl">
        <Media
          image={practiceImage(area.slug, area.image)}
          alt=""
          className="transition duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <H className="mt-4 font-serif text-xl">{area.title}</H>
      <p className="mt-2 flex-1 text-sm leading-7 text-ink-700 md:line-clamp-2">
        {area.summary}
      </p>
      <MotionLink
        href={`/practice-areas/${area.slug}`}
        whileHover={INTERACTION.button.whileHover}
        whileTap={INTERACTION.button.whileTap}
        transition={TRANSITIONS.hover}
        className={buttonClass("dark", "mt-4 w-full rounded-xl! py-2.5")}
        aria-label={`Learn more about ${area.title}`}
      >
        Learn More <ArrowRight className="size-4" aria-hidden />
      </MotionLink>
    </motion.article>
  );
}

export type PersonCardDetails = {
  /** In API order: the primary area comes first, and it is the only one the card shows. */
  practiceAreas: { slug: string; title: string }[];
  summary: string | null;
};

const MANDATE_LINK = {
  label: "Discuss a Mandate",
  href: "action:mandate",
  kind: "action" as const,
};

/**
 * Figma partner card ("Partner Grid") with the "HOVER ANIMATION" state: hovering (or focusing)
 * the white "+" square grows into a panel over the photo with the role, primary practice area (the first in the list),
 * a short summary and "Discuss a Mandate". On touch screens the "+" toggles the panel.
 * The name still opens the attorney's profile.
 */
/** What a directory card shows (A6: the People page's `directoryCard`). Both on unless the editor turns them off. */
export type PersonCardOptions = { showTitle?: boolean; showPracticeAreas?: boolean };

export function PersonCard({
  person,
  details,
  options,
}: {
  person: PersonSummary;
  details?: PersonCardDetails;
  options?: PersonCardOptions | null;
}) {
  const showTitle = options?.showTitle ?? true;
  const showPracticeAreas = options?.showPracticeAreas ?? true;
  const href = `/people/${person.slug}`;
  const [open, setOpen] = useState(false);
  const panelId = `person-panel-${person.slug}`;
  return (
    <motion.article
      whileHover={INTERACTION.card.whileHover}
      transition={TRANSITIONS.hover}
      data-open={open || undefined}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setOpen(false);
      }}
      className="group/card relative flex flex-col gap-1.5 rounded-3xl bg-white p-2 transition-shadow duration-300 hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden rounded-[16px] bg-card-blue">
        {/* The photo opens the profile too. It sits under the "+" panel, and the name link is the one in the tab order. */}
        <Link href={href} tabIndex={-1} aria-hidden className="block size-full">
          <Media
            image={personPhoto(person.slug, person.photo)}
            alt={`Portrait of ${person.displayName}`}
            placeholder="portrait"
            name={person.displayName}
            sizes="(min-width:1024px) 440px, (min-width:640px) 50vw, 100vw"
            className="object-top"
          />
        </Link>

        {/* The "+" square that grows into the panel (top-right anchored, like the Figma smart animate). */}
        <div
          id={panelId}
          className={cn(
            "group/panel absolute right-4 top-4 z-20 overflow-hidden rounded-xs bg-white text-ink shadow-sm",
            "size-9 transition-[width,height,border-radius] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            "group-data-open/card:h-[calc(100%-32px)] group-data-open/card:w-[calc(100%-32px)] group-data-open/card:rounded-[16px]",
          )}
        >
          <button
            type="button"
            onClick={() => setOpen((isOpen) => !isOpen)}
            onPointerEnter={(event) => {
              if (event.pointerType === "mouse") setOpen(true);
            }}
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={`${open ? "Hide" : "Show"} details for ${person.displayName}`}
            className="absolute right-0 top-0 z-30 grid size-9 place-items-center rounded-xs text-ink"
          >
            <svg
              viewBox="0 0 14 14"
              className="size-3.5 transition-transform duration-300 group-data-open/card:rotate-45"
              aria-hidden
            >
              <path d="M0 7h14M7 0v14" stroke="currentColor" strokeWidth="1" />
            </svg>
          </button>
          <div
            className={cn(
              "flex h-full w-[calc(100%)] min-w-60 flex-col p-5 opacity-0 transition-opacity duration-200 md:p-6",
              "group-data-open/card:opacity-100 group-data-open/card:delay-200",
            )}
          >
            {showTitle ? <p className="text-lg leading-tight">{person.roleLabel}</p> : null}
            <ul className={cn("flex flex-wrap gap-1.5", showTitle && "mt-3", showPracticeAreas && "min-h-6")}>
              {(showPracticeAreas ? (details?.practiceAreas ?? person.practiceAreas) : []).slice(0, 1).map((area) => (
                <li key={area.slug} className="max-w-full">
                  <Link
                    href={`/practice-areas/${area.slug}`}
                    tabIndex={-1}
                    className="inline-block max-w-full truncate rounded-sm border-[0.5px] border-gray bg-mist px-2 py-1.5 text-[11px] leading-none hover:border-ink"
                  >
                    {area.title}
                  </Link>
                </li>
              ))}
            </ul>
            {details?.summary ? (
              <p className="mt-3 line-clamp-5 text-[15px] italic leading-7 text-ink">
                {details.summary}
              </p>
            ) : null}
            <div className="mt-auto flex flex-col gap-2 pt-4">
              <SmartLink
                link={MANDATE_LINK}
                practiceArea={(details?.practiceAreas ?? person.practiceAreas)[0]?.slug}
                attorney={person.slug}
                className={buttonClass("dark", "w-full")}
              />
              <Link
                href={href}
                className="text-center text-xs text-stone underline underline-offset-2 hover:text-ink"
              >
                View full profile
              </Link>
            </div>
          </div>
        </div>
      </div>
      <div className="flex min-h-21 items-center justify-between gap-3 rounded-[16px] bg-ink p-4 text-white">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-medium leading-tight md:text-xl">
            <Link href={href} className="hover:underline">
              {person.displayName}
            </Link>
          </h3>
          {showTitle ? (
            <p className="truncate text-base leading-6 tracking-[-0.02em] text-mist">
              {person.roleLabel}
            </p>
          ) : null}
        </div>
        {person.linkedinUrl ? (
          <motion.a
            href={person.linkedinUrl}
            target="_blank"
            rel="noopener noreferrer"
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.9 }}
            transition={TRANSITIONS.hover}
            className="relative z-10 shrink-0"
            aria-label={`${person.displayName} on LinkedIn`}
          >
            <SocialIcon name="linkedin" className="size-6" />
          </motion.a>
        ) : (
          <SocialIcon name="linkedin" className="size-6 shrink-0" />
        )}
      </div>
    </motion.article>
  );
}

function AuthorLine({ author }: { author: Insight["author"] }) {
  const view = authorView(author);
  const body = (
    <>
      <AuthorAvatar view={view} className="size-7.5" sizes="30px" />
      <span className="flex min-w-0 flex-col gap-0.5 leading-none">
        <span className={cn("block truncate text-xs text-ink", view.href && "group-hover/author:underline")}>{view.name}</span>
        <span className="block truncate text-[10px] text-ink/80">{view.label}</span>
      </span>
    </>
  );
  return view.href ? (
    <Link href={view.href} className="group/author flex min-w-0 items-center gap-2">
      {body}
    </Link>
  ) : (
    <span className="flex min-w-0 items-center gap-2">{body}</span>
  );
}

/** The card image: a link to the article (kept out of the tab order; the title link is the one announced), or a plain block. */
function ConditionalLink({ href, className, children }: { href: string | null; className: string; children: ReactNode }) {
  return href ? (
    <Link href={href} className={className} tabIndex={-1} aria-hidden>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

export function InsightCard({
  insight,
  className,
  linkable = true,
}: {
  insight: Insight;
  className?: string;
  /** False while the story has no article yet: the card shows, but nothing on it links to the empty page. */
  linkable?: boolean;
}) {
  const href = `/insights/${insight.slug}`;
  const ctaLabel = (
    <>
      {insight.format === "video" ? "Watch Video" : insight.cta?.label || "Read More"}{" "}
      <ArrowUpRight className="size-3.5" aria-hidden />
    </>
  );
  const ctaClass =
    "inline-flex shrink-0 origin-right items-center gap-1 rounded-sm border-[0.5px] border-gray px-3 py-2 text-xs leading-none text-ink transition-colors";
  const date = formatMonthYear(insight.publishedAt);
  const isVideo = insight.format === "video";
  return (
    <motion.article
      whileHover={INTERACTION.card.whileHover}
      whileTap={INTERACTION.card.whileTap}
      transition={TRANSITIONS.hover}
      className={cn("group flex h-full flex-col", className)}
    >
      <ConditionalLink
        href={linkable ? href : null}
        className="relative block aspect-437/271 overflow-hidden rounded-sm"
      >
        <Media
          image={insightCardCover(insight.slug, insight.coverImage)}
          alt=""
          sizes="(min-width:1024px) 437px, (min-width:640px) 50vw, 85vw"
          className="transition duration-500 group-hover:scale-[1.03]"
        />
        {isVideo ? (
          <span className="absolute inset-0 grid place-items-center">
            <motion.span
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              className="grid size-14 place-items-center rounded-full bg-white/30 backdrop-blur"
            >
              <Play className="size-6 fill-white text-white" />
            </motion.span>
          </span>
        ) : null}
      </ConditionalLink>
      {/* Chips and date stay on one line; long labels truncate rather than wrap. */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 gap-1">
          {insight.chips.slice(0, 2).map((c) => {
            const href = getInsightChipHref(insight, c);
            return (
              <Chip
                key={c}
                title={c}
                href={href}
                className="underline underline-offset-2"
              >
                {c}
              </Chip>
            );
          })}
        </div>
        {date ? (
          <Chip compact className="shrink-0">
            {date}
          </Chip>
        ) : null}
      </div>
      <h3 className="mt-3 line-clamp-3 flex-1 text-base font-medium leading-7 text-ink">
        {linkable ? (
          <Link href={href} className="hover:underline">
            {insight.title}
          </Link>
        ) : (
          insight.title
        )}
      </h3>
      <div className="mt-3 flex items-center justify-between gap-3 overflow-visible">
        <AuthorLine author={insight.author} />
        {linkable ? (
          <MotionLink
            href={href}
            whileHover={INTERACTION.button.whileHover}
            whileTap={INTERACTION.button.whileTap}
            transition={TRANSITIONS.hover}
            className={cn(ctaClass, "hover:border-ink")}
          >
            {ctaLabel}
          </MotionLink>
        ) : (
          <span aria-disabled="true" title="Coming soon" className={cn(ctaClass, "cursor-not-allowed opacity-50")}>
            {ctaLabel}
          </span>
        )}
      </div>
    </motion.article>
  );
}
