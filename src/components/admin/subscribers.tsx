"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, Loader2, Search, Trash2, X } from "lucide-react";
import {
  AdminApiError,
  exportSubscribers,
  listSubscribers,
  removeSubscriber,
  type Page,
  type Subscriber,
} from "@/lib/admin/api";
import { ROW_ARROW } from "@/components/admin/ui";

const PAGE_SIZE = 20;
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const fmt = (iso: string) => dateFmt.format(new Date(iso));

function problem(err: unknown) {
  if (err instanceof AdminApiError && err.status === 403) return "Your role can't see the subscriber list.";
  if (err instanceof AdminApiError) return err.message;
  return "Couldn't reach the server. Check your connection and try again.";
}

/** Inbox › Subscribers: the newsletter list, searchable by email, with CSV export and removal on request. */
export function SubscribersView() {
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Page<Subscriber> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState<Subscriber | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Search as the user types, without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await listSubscribers({ q: q || undefined, page, pageSize: PAGE_SIZE }));
    } catch (err) {
      setError(problem(err));
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  async function doExport() {
    setExporting(true);
    try {
      const blob = await exportSubscribers();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `spa-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      setNotice("Downloaded the subscriber list as CSV.");
    } catch (err) {
      setNotice(problem(err));
    } finally {
      setExporting(false);
    }
  }

  const total = result?.meta.total ?? 0;
  const rows = result?.data ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.01em]">Subscribers</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone">
            <span className="rounded-full bg-black/[0.06] px-2.5 py-0.5 text-xs font-medium text-ink">
              {result ? `${total.toLocaleString("en-GB")} ${q ? "found" : "subscribed"}` : "…"}
            </span>
            <span>Newsletter sign-ups from the footer and Insights</span>
          </div>
        </div>
        <button
          type="button"
          onClick={doExport}
          disabled={exporting}
          className="flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-[15px] font-medium text-white disabled:opacity-60 enabled:hover:bg-ink/85"
        >
          {exporting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
          Export
        </button>
      </div>

      <label className="relative mt-7 block">
        <span className="sr-only">Search by email</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by email"
          className="h-12 w-full rounded-xl border border-black/10 bg-white pl-10 pr-4 text-[15px] outline-none focus:border-ink/40"
        />
      </label>

      <div className="mt-5 overflow-hidden rounded-xl border border-black/10 bg-white">
        <table className="w-full text-left text-[15px]">
          <thead className="border-b border-black/10 text-[13px] text-stone">
            <tr>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="hidden px-5 py-3 font-medium sm:table-cell">Joined</th>
              <th className="hidden px-5 py-3 font-medium md:table-cell">Consent</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr
                key={s.id}
                onClick={() => setOpen(s)}
                className="group cursor-pointer border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
              >
                <td className="max-w-0 truncate px-5 py-4 font-medium sm:max-w-none">
                  <button type="button" className="truncate text-left hover:underline" onClick={() => setOpen(s)}>
                    {s.email}
                  </button>
                </td>
                <td className="hidden whitespace-nowrap px-5 py-4 text-stone sm:table-cell">{fmt(s.subscribedAt)}</td>
                <td className="hidden px-5 py-4 text-stone md:table-cell">Text version {s.consent.textVersion}</td>
                <td className="px-5 py-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.06] px-2 py-0.5 text-xs">
                    <span className="size-1.5 rounded-full bg-card-blue" aria-hidden /> Subscribed
                  </span>
                </td>
                <td className="pr-3">
                  <span className={ROW_ARROW}>
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && !result && (
          <p className="flex items-center gap-2 px-5 py-8 text-sm text-stone" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden /> Loading subscribers…
          </p>
        )}
        {error && (
          <div className="px-5 py-8 text-sm" role="alert">
            <p className="text-danger">{error}</p>
            <button type="button" onClick={() => void load()} className="mt-2 underline hover:opacity-70">
              Try again
            </button>
          </div>
        )}
        {result && !rows.length && !error && (
          <p className="px-5 py-8 text-sm text-stone">{q ? `No subscriber matches “${q}”.` : "Nobody has subscribed yet."}</p>
        )}
      </div>

      {result && result.meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-stone">
          <span>
            Page {result.meta.page} of {result.meta.totalPages}
          </span>
          <div className="flex gap-2">
            <PageButton disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)} label="Previous page">
              <ChevronLeft className="size-4" />
            </PageButton>
            <PageButton disabled={page >= result.meta.totalPages || loading} onClick={() => setPage((p) => p + 1)} label="Next page">
              <ChevronRight className="size-4" />
            </PageButton>
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-sm leading-6 text-stone">
        From “Subscribe for legal insights” in the footer and on Insights. People leave through /unsubscribe or the
        link in each email.
      </p>

      {open && (
        <SubscriberPanel
          subscriber={open}
          onClose={() => setOpen(null)}
          onRemoved={(email) => {
            setOpen(null);
            setNotice(`Removed ${email} from the list.`);
            void load();
          }}
        />
      )}

      {notice && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
          {notice}
        </div>
      )}
    </div>
  );
}

function PageButton({ disabled, onClick, label, children }: { disabled: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      className="flex size-9 items-center justify-center rounded-lg border border-black/10 bg-white text-ink disabled:opacity-40 enabled:hover:bg-black/[0.03]"
    >
      {children}
    </button>
  );
}

/** One subscriber, with removal on request (the design's flow 2: open, confirm, done). */
function SubscriberPanel({
  subscriber,
  onClose,
  onRemoved,
}: {
  subscriber: Subscriber;
  onClose: () => void;
  onRemoved: (email: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await removeSubscriber(subscriber.id);
      onRemoved(subscriber.email);
    } catch (err) {
      setError(problem(err));
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscriber-title"
        className="w-full max-w-[440px] rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="subscriber-title" className="break-all text-lg font-semibold">
            {subscriber.email}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 p-1 text-stone rounded-md hover:bg-black/[0.05] hover:text-ink">
            <X className="size-5" />
          </button>
        </div>
        <dl className="mt-5 space-y-3 text-sm">
          <Row label="Status" value="Subscribed" />
          <Row label="Joined" value={fmt(subscriber.subscribedAt)} />
          <Row
            label="Consent"
            value={subscriber.consent.given ? `Given ${fmt(subscriber.consent.at)}, text version ${subscriber.consent.textVersion}` : "Not recorded"}
          />
        </dl>

        {confirming ? (
          <div className="mt-6 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm">
            <p className="font-medium">Remove {subscriber.email}?</p>
            <p className="mt-1 text-stone">They stop getting the newsletter. They can subscribe again from the website.</p>
            {error && <p className="mt-2 text-danger">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirming(false)} className="h-9 rounded-lg border border-black/10 px-4 hover:bg-black/[0.03]">
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="flex h-9 items-center gap-2 rounded-lg bg-danger px-4 font-medium text-white disabled:opacity-60 enabled:hover:bg-danger/90"
              >
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
                Remove
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-6 flex h-10 items-center gap-2 rounded-lg border border-danger/30 px-4 text-sm font-medium text-danger hover:bg-danger/[0.05]"
          >
            <Trash2 className="size-4" aria-hidden /> Remove from list
          </button>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4">
      <dt className="w-20 shrink-0 text-stone">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
