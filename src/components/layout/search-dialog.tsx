"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { API_BASE_URL } from "@/lib/env";
import {
  PersonDetail,
  SearchResults,
  type SearchResults as Results,
} from "@/lib/api/schemas";
import { Logo } from "@/components/ui/logo";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import type { ApiLink, SystemPages } from "@/lib/api/schemas";
import { InsightCard, PersonCard, PracticeAreaCard, type PersonCardDetails } from "@/components/sections/cards";
import { MotionList, MotionListItem } from "@/components/ui/motion-primitives";
import { INTERACTION, TRANSITIONS } from "@/lib/motion";
import { personCardSummary } from "@/lib/person-card-summary";
import { loadInsightsIndex, publicationsOf } from "@/lib/insights-index";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; results: Results; cardDetails: Record<string, PersonCardDetails>; warning?: string };

function matchesPersonName(query: string, name: string) {
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const normalizedName = name.toLocaleLowerCase();
  if (normalizedName.includes(normalizedQuery)) return true;

  const words = normalizedQuery.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((word) => word.length > 1 && normalizedName.includes(word));
}

/**
 * Full-screen site search, following the "NAV SEARCH" frames: a white page with the
 * search field in the header row, an empty state, then result cards.
 * Calls the public /search endpoint from the browser, debounced (60 requests/minute limit).
 */
export function SearchDialog({
  open,
  onClose,
  firmName,
  descriptor,
  text,
  logo,
}: {
  open: boolean;
  onClose: () => void;
  firmName: string;
  descriptor: string;
  /** The firm's own helper text, no-results message and suggested links (A3); null keeps the site's copy. */
  text?: SystemPages["search"];
  logo?: string | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.documentElement.style.overflow = "hidden";
      setTimeout(() => inputRef.current?.focus(), 10);
    }
    if (!open && el.open) {
      el.close();
      document.documentElement.style.overflow = "";
    }
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/search?q=${encodeURIComponent(term.slice(0, 100))}`, {
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        if (res.status === 429) throw new Error("You're searching quickly. Please wait a moment and try again.");
        if (!res.ok) throw new Error("Search is unavailable right now.");
        const json = await res.json();
        const parsed = SearchResults.safeParse(json?.data);
        if (!parsed.success) throw new Error("Search is unavailable right now.");

        const matchedPeople = parsed.data.people.filter((person) =>
          matchesPersonName(term, person.displayName),
        );
        const personLookups = await Promise.allSettled(
          matchedPeople.map(async (person) => {
            const personRes = await fetch(
              `${API_BASE_URL}/people/${encodeURIComponent(person.slug)}`,
              {
                signal: controller.signal,
                headers: { Accept: "application/json" },
              },
            );
            if (!personRes.ok) throw new Error("Could not load attorney publications.");
            const personJson = await personRes.json();
            const parsedPerson = PersonDetail.safeParse(personJson?.data);
            if (!parsedPerson.success) throw new Error("Unexpected attorney response.");
            return {
              slug: person.slug,
              publications: [
                ...(parsedPerson.data.recentPublications ?? []),
                ...(parsedPerson.data.insights ?? []),
              ],
              cardDetails: {
                practiceAreas: parsedPerson.data.practiceAreas,
                summary: personCardSummary(parsedPerson.data.bio, parsedPerson.data.quote),
              },
            };
          }),
        );

        // On the static site, an attorney's full publication list (the same one "View all" on their profile shows);
        // the profile response only carries a few recent ones.
        const index = matchedPeople.length > 0 ? await loadInsightsIndex().catch(() => null) : null;
        const insightsBySlug = new Map(parsed.data.insights.map((insight) => [insight.slug, insight]));
        for (const person of index ? matchedPeople : []) {
          for (const insight of publicationsOf(index!, person.slug)) insightsBySlug.set(insight.slug, insight);
        }
        const cardDetails: Record<string, PersonCardDetails> = {};
        for (const lookup of personLookups) {
          if (lookup.status !== "fulfilled") continue;
          cardDetails[lookup.value.slug] = lookup.value.cardDetails;
          for (const insight of lookup.value.publications) insightsBySlug.set(insight.slug, insight);
        }

        if (controller.signal.aborted) return;
        setState({
          status: "done",
          results: {
            ...parsed.data,
            people: matchedPeople,
            insights: [...insightsBySlug.values()],
          },
          cardDetails,
          warning: personLookups.some((lookup) => lookup.status === "rejected")
            ? "Some attorney details or articles could not be loaded. Search results may be incomplete."
            : undefined,
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setState({ status: "error", message: (err as Error).message });
      }
    }, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [q]);

  const close = () => {
    document.documentElement.style.overflow = "";
    onClose();
  };

  const r = state.status === "done" ? state.results : null;
  const cardDetails = state.status === "done" ? state.cardDetails : {};
  const total = r ? r.practiceAreas.length + r.people.length + r.insights.length : 0;

  return (
    <dialog
      ref={ref}
      onClose={close}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label="Search the site"
      className="m-0 h-dvh max-h-none w-screen max-w-none bg-white p-0 text-ink backdrop:bg-transparent"
    >
      <div className="sticky top-0 z-10 border-b border-mist-200 bg-white">
        <div className="container-site flex h-(--header-h) items-center gap-4">
          <Link href="/" onClick={close} className="hidden shrink-0 md:block" aria-label={`${firmName} home`}>
            <Logo src={logo} firmName={firmName} descriptor={descriptor} tone="dark" />
          </Link>
          <div className="flex flex-1 items-center gap-3 rounded-full bg-mist px-4 md:mx-8">
            <Search className="size-4 text-stone" aria-hidden />
            <input
              ref={inputRef}
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={100}
              placeholder="Search for anything on our website…"
              aria-label="Search"
              className="h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-stone-400"
            />
            {state.status === "loading" ? <Loader2 className="size-4 animate-spin text-stone" aria-label="Searching" /> : null}
          </div>
          <motion.button
            type="button"
            onClick={close}
            whileHover={{ scale: 1.1, rotate: 90 }}
            whileTap={INTERACTION.iconButton.whileTap}
            transition={TRANSITIONS.hover}
            className="grid size-10 place-items-center rounded-full bg-ink text-white transition-colors hover:bg-ink-700"
            aria-label="Close search"
          >
            <X className="size-4" />
          </motion.button>
        </div>
      </div>

      <div className="container-site py-10" aria-live="polite">
        {state.status === "idle" || state.status === "loading" ? (
          <EmptyState
            title="Search The Firm's Site"
            text={text?.helperText || "Find practice areas, attorneys and insights. Type at least two characters."}
            links={text?.links}
            onLink={close}
          />
        ) : null}
        {state.status === "error" ? <EmptyState title="Search is unavailable" text={state.message} /> : null}
        {state.status === "done" && state.warning ? (
          <p role="status" className="mb-6 text-sm text-stone">
            {state.warning}
          </p>
        ) : null}
        {r && total === 0 ? (
          <EmptyState
            title={`No results for “${q.trim()}”`}
            text={text?.noResultsMessage || "Try a different word, such as a practice area or an attorney's name."}
            links={text?.links}
            onLink={close}
          />
        ) : null}

        {r && total > 0 ? (
          <div className="space-y-12" onClick={(e) => (e.target as HTMLElement).closest("a") && close()}>
            {r.practiceAreas.length > 0 ? (
              <ResultGroup title="Practice Areas" count={r.practiceAreas.length}>
                {r.practiceAreas.map((a) => (
                  <MotionListItem key={a.id}>
                    <PracticeAreaCard area={a} />
                  </MotionListItem>
                ))}
              </ResultGroup>
            ) : null}
            {r.people.length > 0 ? (
              <ResultGroup title="Attorneys" count={r.people.length}>
                {r.people.map((p) => (
                  <MotionListItem key={p.id}>
                    <PersonCard person={p} details={cardDetails[p.slug]} />
                  </MotionListItem>
                ))}
              </ResultGroup>
            ) : null}
            {r.insights.length > 0 ? (
              <ResultGroup title="Insights & News" count={r.insights.length}>
                {r.insights.map((i) => (
                  <MotionListItem key={i.id}>
                    <InsightCard insight={i} />
                  </MotionListItem>
                ))}
              </ResultGroup>
            ) : null}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

function EmptyState({ title, text, links, onLink }: { title: string; text: string; links?: ApiLink[]; onLink?: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={TRANSITIONS.smooth}
      className="flex min-h-[50vh] flex-col items-center justify-center text-center"
    >
      <span className="grid size-16 place-items-center rounded-full bg-mist">
        <Search className="size-6 text-stone" aria-hidden />
      </span>
      <p className="mt-4 font-serif text-2xl">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-stone">{text}</p>
      {links && links.length > 0 ? (
        <ul className="mt-6 flex flex-wrap justify-center gap-2">
          {links.map((link) => (
            <li key={link.href}>
              <span onClick={onLink}>
                <SmartLink link={link} className={buttonClass("pill")} />
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </motion.div>
  );
}

function ResultGroup({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="flex items-baseline gap-2 font-serif text-2xl">
        {title} <span className="font-sans text-sm text-stone">{count}</span>
      </h2>
      <MotionList className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</MotionList>
    </section>
  );
}
