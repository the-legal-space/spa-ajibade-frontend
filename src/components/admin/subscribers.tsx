"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, Trash2 } from "lucide-react";
import {
  exportSubscribers,
  listSubscribers,
  removeSubscriber,
  type ExportWho,
  type Subscriber,
  type SubscriberFilter,
} from "@/lib/admin/api";
import {
  Button,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  InfoCard,
  LoadState,
  PageHeader,
  ROW_ARROW,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  downloadBlob,
  errorText,
  fmtDate,
  inputClass,
  lagosDay,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const PAGE_SIZE = 20;

/** Inbox › Subscribers: the newsletter list, searchable by email, with export and removal on request. */
export function SubscribersView() {
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<SubscriberFilter>("subscribed");
  // "See who unsubscribed" (Other pages) opens this list on the ones who left.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("show") === "unsubscribed") {
      setFilter("unsubscribed");
    }
  }, []);
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Subscriber | null>(null);
  const [exporting, setExporting] = useState(false);
  const [toast, showToast] = useToast();

  // Search as the user types, without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(query.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const { data, error, loading, reload } = useAsync(
    () => listSubscribers({ q: q || undefined, filter, page, pageSize: PAGE_SIZE }),
    [q, filter, page],
  );
  const rows = data?.data ?? [];
  const meta = data?.meta;
  const counts = meta?.counts;
  const withCount = (label: string, n?: number) =>
    n === undefined ? label : `${label} (${n.toLocaleString("en-GB")})`;

  return (
    <div>
      <PageHeader
        title="Subscribers"
        chip={counts && <CountChip>{counts.subscribed.toLocaleString("en-GB")} subscribed</CountChip>}
        meta="Newsletter sign-ups from the website"
        actions={
          <Button variant="primary" disabled={!meta} onClick={() => setExporting(true)}>
            <FileDown className="size-4" aria-hidden /> Export
          </Button>
        }
      />
      <div className="mt-4">
        <Segmented
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setPage(1);
          }}
          options={[
            { value: "subscribed", label: withCount("Subscribed", counts?.subscribed) },
            { value: "joined_this_month", label: withCount("Joined this month", counts?.joinedThisMonth) },
            { value: "unsubscribed", label: withCount("Unsubscribed", counts?.unsubscribed) },
          ]}
        />
      </div>
      <div className="mt-5">
        <SearchBox value={query} onChange={setQuery} placeholder="Search by email" />
      </div>
      <LoadState loading={loading && !data} error={error} onRetry={reload} label="subscribers" />
      {data && !error && (
        <div className="mt-5">
          <Table head={["Email", "Joined", "Signed up on", "Status"]}>
            {rows.map((s) => (
              <tr
                key={s.id}
                onClick={() => setOpen(s)}
                className="group cursor-pointer border-b border-[#f0f2f5] last:border-0 hover:bg-[#f5f7fa]"
              >
                <td className="max-w-[280px] truncate py-4 pl-5 pr-4 font-medium">
                  <button type="button" className="truncate text-left hover:underline" onClick={() => setOpen(s)}>
                    {s.email}
                  </button>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">{fmtDate(s.subscribedAt)}</td>
                <td className="max-w-[160px] truncate px-4 py-4 text-stone">{pageName(s.signedUpOn)}</td>
                <td className="px-4 py-4">
                  <SubscriberStatus subscriber={s} />
                </td>
                <td className="pr-3">
                  <span className={ROW_ARROW}>
                    <ChevronRight className="size-4" aria-hidden />
                  </span>
                </td>
              </tr>
            ))}
            {!rows.length && <EmptyRow colSpan={4}>{q ? `No one matches “${q}”.` : "Nobody here yet."}</EmptyRow>}
          </Table>
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-stone">
          <span>
            Page {meta.page} of {meta.totalPages}
          </span>
          <div className="flex gap-2">
            <Button className="size-9 px-0" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <Button className="size-9 px-0" aria-label="Next page" disabled={page >= meta.totalPages || loading} onClick={() => setPage(page + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}
      <p className="mt-6 text-center text-sm leading-6 text-stone">
        People leave through the unsubscribe page or the link in each email. You don&apos;t need to remove them here.
      </p>

      {open && (
        <SubscriberDialog
          subscriber={open}
          onClose={() => setOpen(null)}
          onRemoved={() => {
            setOpen(null);
            showToast(`Removed ${open.email}. The request is logged.`);
            void reload();
          }}
        />
      )}
      {exporting && meta && (
        <ExportDialog
          counts={meta.counts}
          lastExportAt={meta.lastExportAt}
          onClose={() => setExporting(false)}
          onDone={() => {
            setExporting(false);
            showToast("Downloaded. Import it into the email platform.");
            void reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

function pageName(path: string | null) {
  if (!path) return "Not recorded";
  return path === "/" ? "Home" : path;
}

function SubscriberStatus({ subscriber }: { subscriber: Subscriber }) {
  return subscriber.status === "subscribed" ? (
    <StatusPill tone="dot">Subscribed</StatusPill>
  ) : (
    <StatusPill tone="outline">Unsubscribed</StatusPill>
  );
}

/** Which addresses to download. The usual choice, people who joined since last time, comes first. */
function ExportDialog({
  counts,
  lastExportAt,
  onClose,
  onDone,
}: {
  counts: { subscribed: number; unsubscribed: number; joinedSinceLastExport: number };
  lastExportAt: string | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [who, setWho] = useState<ExportWho>(lastExportAt ? "since_last_export" : "subscribed");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choices: { value: ExportWho; label: string; count: number }[] = [
    { value: "subscribed", label: "Everyone subscribed", count: counts.subscribed },
    { value: "everyone", label: "Everyone, with the ones who left", count: counts.subscribed + counts.unsubscribed },
  ];
  if (lastExportAt) {
    choices.unshift({
      value: "since_last_export",
      label: `New since the last export, ${fmtDate(lastExportAt)}`,
      count: counts.joinedSinceLastExport,
    });
  }

  async function download() {
    setBusy(true);
    setError(null);
    try {
      downloadBlob(await exportSubscribers(who), `spa-subscribers-${lagosDay(new Date())}.csv`);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Export subscribers"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy} onClick={download}>
            {busy ? "Getting it ready…" : "Download"}
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {choices.map((c) => (
          <label key={c.value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#d0d5dd] px-3 py-2.5 text-[15px] hover:border-ink/40 has-[:checked]:border-ink">
            <input type="radio" name="who" checked={who === c.value} onChange={() => setWho(c.value)} />
            {c.label}
            <span className="ml-auto text-sm text-stone">{c.count.toLocaleString("en-GB")}</span>
          </label>
        ))}
      </div>
      <p className="mt-3 text-xs text-stone">A spreadsheet (CSV) that opens in Excel. Each export is logged.</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** One subscriber, with removal on request: open, confirm, done. */
function SubscriberDialog({ subscriber, onClose, onRemoved }: { subscriber: Subscriber; onClose: () => void; onRemoved: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await removeSubscriber(subscriber.id, note);
      onRemoved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const { consent } = subscriber;
  return (
    <Dialog title={subscriber.email} onClose={onClose}>
      <InfoCard
        title="Details"
        rows={[
          ["Status", <SubscriberStatus key="s" subscriber={subscriber} />],
          ["Joined", fmtDate(subscriber.subscribedAt)],
          ["Signed up on", pageName(subscriber.signedUpOn)],
          ...(subscriber.unsubscribedAt ? ([["Left", fmtDate(subscriber.unsubscribedAt)]] as [string, string][]) : []),
          ["Consent", consent.given ? `Given ${fmtDate(consent.at)}, wording ${consent.textVersion}` : "Not recorded"],
        ]}
      />
      {confirming ? (
        <div className="mt-6 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm">
          <p className="font-medium">Remove them for good?</p>
          <p className="mt-1 text-stone">
            Their address and consent record are deleted, and this address can&apos;t sign up again. Only do this when they ask to be deleted.
          </p>
          <div className="mt-3">
            <Field label="Note (optional)" hint="For the privacy log. Leave out their name and address.">
              <input value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} className={inputClass} placeholder="Asked by phone" />
            </Field>
          </div>
          {error && <p className="mt-2 text-danger">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <Button className="h-9 text-sm" onClick={() => setConfirming(false)}>
              Cancel
            </Button>
            <Button variant="danger" className="h-9 text-sm" disabled={busy} onClick={remove}>
              Remove for good
            </Button>
          </div>
        </div>
      ) : (
        <Button className="mt-6 text-sm text-danger" onClick={() => setConfirming(true)}>
          <Trash2 className="size-4" aria-hidden /> Remove for good
        </Button>
      )}
    </Dialog>
  );
}
