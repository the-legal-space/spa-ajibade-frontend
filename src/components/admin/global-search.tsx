"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { searchAdmin, type SearchHit } from "@/lib/admin/content";
import { errorText } from "@/components/admin/ui";

/** The magnifier in the top bar, and ⌘K / Ctrl+K: one search across people, bookings, messages, chats, blocks and settings. */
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
      <button type="button" onClick={() => setOpen(true)} aria-label="Search (⌘K)" title="Search (⌘K)" className="flex size-9 items-center justify-center rounded-full text-ink-700 hover:bg-black/[0.05]">
        <Search className="size-[18px]" />
      </button>
      {/* Rendered into <body>: the top bar uses backdrop-blur, which would trap the full-screen backdrop inside the bar. */}
      {open && createPortal(<SearchPanel onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function SearchPanel({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      searchAdmin(q).then(
        (h) => live && (setHits(h), setActive(0), setError(null)),
        (err) => live && setError(errorText(err)),
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const go = (h: SearchHit) => {
    onClose();
    router.push(h.href);
  };
  const groups = [...new Set(hits.map((h) => h.group))];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-[12vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Search" onClick={(e) => e.stopPropagation()} className="w-full max-w-[560px] overflow-hidden rounded-2xl bg-white shadow-xl">
        <div className="flex items-center gap-3 border-b border-black/10 px-4">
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
            placeholder="Search people, bookings, messages, settings"
            className="h-14 flex-1 bg-transparent text-[16px] outline-none"
            aria-label="Search the admin"
          />
          <kbd className="rounded border border-black/15 px-1.5 text-[11px] text-stone">esc</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto py-2">
          {error && <p className="px-4 py-3 text-sm text-stone">{error}</p>}
          {!error && q.trim().length >= 2 && !hits.length && <p className="px-4 py-3 text-sm text-stone">Nothing matched “{q.trim()}”.</p>}
          {!error && q.trim().length < 2 && <p className="px-4 py-3 text-sm text-stone">Type a name, a client, a subject or a setting.</p>}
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
                    className={cn("flex w-full items-center justify-between gap-4 px-4 py-2 text-left text-[15px] hover:bg-black/[0.04]", i === active && "bg-black/[0.05]")}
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
