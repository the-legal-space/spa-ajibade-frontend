"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { searchAdmin, type SearchHit } from "@/lib/admin/content";
import { errorText } from "@/components/admin/ui";
import { useAdminAuth } from "@/components/admin/auth";
import { navFor } from "@/components/admin/nav";

type Hit = Omit<SearchHit, "group"> & { group: SearchHit["group"] | "Go to" };

// Everyday words people use for each screen, so "jobs" finds Careers and "CSR" finds Responsible Business.
const WORDS: Record<string, string> = {
  "/admin/pages/home/": "homepage front page hero carousel banner intro",
  "/admin/pages/about/": "about us who we are firm history track record values",
  "/admin/awards/": "awards rankings recognition chambers iflr global law experts badges",
  "/admin/practice-areas/": "practice areas services expertise departments key contacts",
  "/admin/people/": "people team lawyers attorneys partners associates management consultants staff profiles bios photos",
  "/admin/insights/": "insights news articles blog posts publications newsletters events topics categories tags",
  "/admin/careers/": "careers jobs roles vacancies hiring recruitment applications",
  "/admin/responsible-business/": "responsible business csr community outreach pro bono charity activities stories partners causes",
  "/admin/legal/": "terms of use privacy policy legal cookies",
  "/admin/pages/": "other pages unsubscribe 404 not found search discuss a mandate",
  "/admin/messages/": "messages enquiries inbox contact form",
  "/admin/subscribers/": "subscribers newsletter mailing list emails",
  "/admin/media/": "media images pictures photos pdfs videos files uploads library broken links",
  "/admin/blocks/": "shared blocks header menu navigation footer top bar announcement faqs closing banner",
  "/admin/users/": "users roles accounts permissions passwords access sign in",
  "/admin/activity/": "activity log history audit who changed",
  "/admin/settings/": "site settings logo favicon seo google redirects notifications trash",
  "/admin/chats/": "ai chats assistant chatbot",
};

/** The magnifier in the top bar, and ⌘K / Ctrl+K: one search across people, messages, chats, blocks and settings. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="Search or go to a page (⌘K)" title="Search or go to a page (⌘K)" className="flex size-9 items-center justify-center rounded-full text-ink-700 hover:bg-[#eaecf0] xl:h-9 xl:w-60 xl:justify-start xl:gap-2 xl:rounded-xl xl:border xl:border-[#e4e7ec] xl:bg-white xl:px-3 xl:text-[14px] xl:text-stone xl:hover:border-[#c9d0da] xl:hover:bg-white">
        <Search className="size-[18px] xl:size-4" />
        <span className="hidden xl:inline">Search or go to a page</span>
        <kbd className="ml-auto hidden rounded border border-[#e4e7ec] px-1.5 text-[11px] xl:inline">⌘K</kbd>
      </button>
      {/* Rendered into <body>: the top bar uses backdrop-blur, which would trap the full-screen backdrop inside the bar. */}
      {open && createPortal(<SearchPanel onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { user } = useAdminAuth();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<SearchHit[]>([]);
  // The screens this person can open, matched on their name and everyday words. With nothing typed,
  // all of them show, so the box doubles as a list of every page.
  const needle = q.trim().toLowerCase();
  const screens: Hit[] = navFor(user?.permissions ?? [])
    .flatMap((group) => group.items.map((item) => ({ item, group: group.label })))
    .filter(({ item }) => item.ready)
    .filter(
      ({ item }) =>
        needle.length < 2 ||
        needle
          .split(/\s+/)
          .every((word) => `${item.label} ${WORDS[item.href] ?? ""}`.toLowerCase().includes(word)),
    )
    .map(({ item, group }) => ({ group: "Go to", label: item.label, detail: group, href: item.href }));
  const hits: Hit[] = [...screens, ...(needle.length >= 2 ? found : [])];
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      setActive(0);
      searchAdmin(q).then(
        (h) => live && (setFound(h), setError(null)),
        (err) => live && setError(errorText(err)),
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const go = (h: Hit) => {
    onClose();
    router.push(h.href);
  };
  const groups = [...new Set(hits.map((h) => h.group))];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()} className="w-full max-w-[560px] overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center gap-3 border-b border-[#e4e7ec] px-4">
          <Search className="size-4 text-stone" aria-hidden />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (e.key === "ArrowDown" ? Math.min(a + 1, hits.length - 1) : Math.max(a - 1, 0)));
              }
              if (e.key === "Enter" && hits[active]) go(hits[active]);
            }}
            placeholder="Search, or type a page: jobs, awards, footer…"
            className="h-14 flex-1 bg-transparent text-[16px] outline-none"
            aria-label="Search the admin"
          />
          <kbd className="rounded border border-[#d0d5dd] px-1.5 text-[11px] text-stone">esc</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto py-2">
          {error && <p className="px-4 py-3 text-sm text-stone">{error}</p>}
          {!error && q.trim().length >= 2 && !hits.length && <p className="px-4 py-3 text-sm text-stone">Nothing matched “{q.trim()}”.</p>}
          {!error && q.trim().length < 2 && <p className="px-4 pb-1 pt-1 text-sm text-stone">Type a name, an article, a setting or a word like “jobs”. Or pick a page:</p>}
          {groups.map((g) => (
            <div key={g}>
              <p className="px-4 pb-1 pt-2 text-[11px] font-semibold text-stone">{g}</p>
              {hits.map((h, i) =>
                h.group === g ? (
                  <button
                    key={`${h.href}-${i}`}
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(h)}
                    className={cn("flex w-full items-center justify-between gap-4 px-4 py-2 text-left text-[15px] hover:bg-[#f5f7fa]", i === active && "bg-[#f2f4f7]")}
                  >
                    <span className="truncate">{h.label}</span>
                    <span className="shrink-0 truncate text-xs text-stone">{h.detail}</span>
                  </button>
                ) : null,
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
