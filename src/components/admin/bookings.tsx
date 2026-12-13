"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, FileDown, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_LABEL,
  LAWYERS,
  OFFICES,
  lawyerById,
  listBookings,
  type Block,
  type Booking,
  type BookingStatus,
} from "@/lib/admin/data";
import { DEMO, thisMonday } from "@/lib/admin/demo";
import { DESIGN_ONLY } from "@/lib/admin/features";
import { exportLiveBookings } from "@/lib/admin/inbox-live";
import {
  Button,
  Chips,
  CountChip,
  EmptyRow,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  downloadBlob,
  errorText,
  fmtDayTime,
  fmtTime,
  lagosDay,
  useAsync,
  useToast,
  type Tone,
} from "@/components/admin/ui";

export const BOOKING_TONE: Record<BookingStatus, Tone> = {
  on_hold: "amber",
  new: "new",
  confirmed: "dot",
  met: "outline",
  engaged: "green",
  declined: "red",
  cancelled: "outline",
};

export function BookingStatusPill({ status }: { status: BookingStatus }) {
  return <StatusPill tone={BOOKING_TONE[status]}>{BOOKING_STATUS_LABEL[status]}</StatusPill>;
}

export function conflictLabel(b: Booking) {
  return b.conflict.state === "not_run" ? "Not run" : b.conflict.state === "clear" ? "Clear" : "Flagged";
}

const bookingHref = (b: Booking) => `/admin/bookings/view/?id=${encodeURIComponent(b.id)}`;

/** Inbox › Bookings: every "Discuss a Mandate" booking, as a week calendar or a filterable list. */
export function BookingsView() {
  const { data, error, loading, reload } = useAsync(listBookings, [], "bookings");
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [toast, showToast] = useToast();
  const bookings = data?.bookings ?? [];
  const fresh = bookings.filter((b) => b.status === "new").length;

  async function exportCsv() {
    const filename = `spa-bookings-${lagosDay(new Date())}.csv`;
    if (!DEMO) {
      try {
        downloadBlob(await exportLiveBookings(), filename);
        showToast("Downloaded the bookings as a spreadsheet.");
      } catch (err) {
        showToast(errorText(err));
      }
      return;
    }
    const rows = bookings.map((b) =>
      [b.clientName, b.company ?? "", b.email, lawyerById(b.lawyerId)?.name ?? "", b.start, b.office, BOOKING_STATUS_LABEL[b.status], conflictLabel(b)]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob([["Client,Company,Email,Lawyer,When,Office,Status,Conflict check", ...rows].join("\n")], { type: "text/csv" });
    downloadBlob(blob, filename);
    showToast("Downloaded the bookings as a spreadsheet.");
  }

  return (
    <div>
      <PageHeader
        title="Bookings"
        chip={data && <CountChip tone="blue">{fresh} new</CountChip>}
        meta="From Discuss a Mandate on every page"
        actions={
          <>
            <Button onClick={exportCsv} disabled={!data}>
              <FileDown className="size-4" aria-hidden /> Export
            </Button>
            <Link href="/admin/blocks/booking/" className="inline-flex h-10 items-center gap-2 rounded-lg border border-black/15 bg-white px-4 text-[15px] font-medium hover:border-black/30">
              <SlidersHorizontal className="size-4" aria-hidden /> Booking settings
            </Link>
          </>
        }
      />
      <div className="mt-6">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "calendar", label: "Calendar" },
            { value: "list", label: `List${data ? ` (${bookings.length})` : ""}` },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="bookings" />
      {data && (view === "calendar" ? <WeekCalendar bookings={bookings} blocks={data.blocks} /> : <BookingList bookings={bookings} />)}
      {toast}
    </div>
  );
}

const FIRST_HOUR = 9;
const HOURS = Array.from({ length: 9 }, (_, i) => FIRST_HOUR + i); // 09:00 to 17:00
const ROW = 48; // px per hour

function WeekCalendar({ bookings, blocks }: { bookings: Booking[]; blocks: Block[] }) {
  const [offset, setOffset] = useState(0);
  const [lawyer, setLawyer] = useState("all");
  const [office, setOffice] = useState("all");
  const [status, setStatus] = useState("all");

  const monday = useMemo(() => {
    const d = thisMonday();
    d.setDate(d.getDate() + offset * 7);
    return d;
  }, [offset]);
  const days = Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    return d;
  });
  const friday = new Date(monday);
  friday.setDate(monday.getDate() + 4);
  const range = `${monday.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${friday.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  const todayKey = lagosDay(new Date());
  const keyOf = (d: Date) => d.toLocaleDateString("en-CA");

  const shown = bookings.filter(
    (b) =>
      b.status !== "cancelled" &&
      (lawyer === "all" || b.lawyerId === lawyer) &&
      (office === "all" || b.office === office) &&
      (status === "all" || b.status === status),
  );
  const shownBlocks = blocks.filter((k) => lawyer === "all" || k.lawyerId === lawyer);

  const place = (iso: string, minutes: number) => {
    const [hour = 0, minute = 0] = fmtTime(iso).split(":").map(Number);
    const top = (hour - FIRST_HOUR + minute / 60) * ROW;
    return { day: lagosDay(iso), top, height: Math.max(22, (minutes / 60) * ROW - 4) };
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button className="h-9 rounded-full px-3.5 text-sm" onClick={() => setOffset(0)}>
          Today
        </Button>
        <button type="button" aria-label="Previous week" onClick={() => setOffset((o) => o - 1)} className="flex size-9 items-center justify-center rounded-full border border-black/15 bg-white hover:bg-black/[0.03]">
          <ChevronLeft className="size-4" />
        </button>
        <button type="button" aria-label="Next week" onClick={() => setOffset((o) => o + 1)} className="flex size-9 items-center justify-center rounded-full border border-black/15 bg-white hover:bg-black/[0.03]">
          <ChevronRight className="size-4" />
        </button>
        <span className="ml-1 text-[17px] font-semibold">{range}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <FilterSelect label="Lawyer" value={lawyer} onChange={setLawyer} options={LAWYERS.map((l) => [l.id, l.name])} />
        <FilterSelect label="Office" value={office} onChange={setOffice} options={OFFICES.map((o) => [o, o])} />
        <FilterSelect label="Status" value={status} onChange={setStatus} options={(["new", "on_hold", "confirmed", "met", "engaged", "declined"] as const).map((s) => [s, BOOKING_STATUS_LABEL[s]])} />
        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs text-stone">
          <StatusPill tone="new">New</StatusPill> waiting for you
          <StatusPill tone="dot">Confirmed</StatusPill>
          <StatusPill tone="outline">Met</StatusPill>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-black/10 bg-white">
        <div className="grid min-w-[720px] grid-cols-[56px_repeat(5,1fr)]">
          <div className="border-b border-black/10" />
          {days.map((d) => (
            <div key={d.toISOString()} className="border-b border-l border-black/10 px-3 py-2.5">
              <p className={cn("text-sm font-semibold", keyOf(d) === todayKey && "text-card-blue")}>
                {d.toLocaleDateString("en-GB", { weekday: "short" })}
              </p>
              <p className="text-xs text-stone">{d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</p>
            </div>
          ))}
          <div>
            {HOURS.map((h) => (
              <div key={h} className="h-12 pr-2 pt-1 text-right text-xs text-stone">
                {String(h).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {days.map((d) => (
            <div key={d.toISOString()} className="relative border-l border-black/10" style={{ height: HOURS.length * ROW }}>
              {HOURS.map((h) => (
                <div key={h} className="h-12 border-b border-black/[0.06]" />
              ))}
              {shownBlocks
                .map((k) => ({ k, p: place(k.start, k.minutes) }))
                .filter(({ p }) => p.day === keyOf(d))
                .map(({ k, p }) => (
                  <div
                    key={k.id}
                    className="absolute inset-x-1 overflow-hidden rounded-md px-2 py-1 text-[11px] text-stone"
                    style={{ top: p.top + 2, height: p.height, background: "repeating-linear-gradient(135deg,#efede6 0 6px,#e6e3da 6px 12px)" }}
                  >
                    {k.label}
                  </div>
                ))}
              {shown
                .map((b) => ({ b, p: place(b.start, b.minutes) }))
                .filter(({ p }) => p.day === keyOf(d))
                .map(({ b, p }) => (
                  <Link
                    key={b.id}
                    href={bookingHref(b)}
                    className={cn(
                      "absolute inset-x-1 overflow-hidden rounded-md border-l-[3px] px-2 py-1 text-xs hover:brightness-95",
                      b.status === "new" ? "border-[#1d4f91] bg-[#e3eefc]" : "border-stone bg-black/[0.05]",
                      b.status === "engaged" && "border-success bg-[#e4f4ea]",
                      b.status === "declined" && "border-danger bg-danger/10",
                    )}
                    style={{ top: p.top + 2, height: p.height }}
                  >
                    <span className="block truncate font-semibold">{b.clientName}</span>
                    <span className="block truncate text-stone">
                      {fmtTime(b.start)} · {lawyerById(b.lawyerId)?.name.replace(/^Dr\. /, "")}
                    </span>
                  </Link>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="relative inline-flex h-9 items-center rounded-full border border-black/15 bg-white pl-3.5 pr-2 text-sm">
      <span className="text-ink">{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="appearance-none bg-transparent pl-1 pr-4 outline-none" aria-label={label}>
        <option value="all">All</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-2.5 text-[10px]" aria-hidden>
        ▾
      </span>
    </label>
  );
}

function BookingList({ bookings }: { bookings: Booking[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | BookingStatus>("all");
  const count = (s: BookingStatus) => bookings.filter((b) => b.status === s).length;
  const needle = q.trim().toLowerCase();
  const rows = bookings
    .filter((b) => status === "all" || b.status === status)
    .filter(
      (b) =>
        !needle ||
        [b.clientName, b.company, lawyerById(b.lawyerId)?.name, b.brief].some((v) => v?.toLowerCase().includes(needle)),
    )
    .sort((a, b) => b.start.localeCompare(a.start));

  return (
    <div className="mt-5">
      <SearchBox value={q} onChange={setQ} placeholder="Search by client, lawyer or brief" />
      <div className="mt-4">
        <Chips
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "All" },
            { value: "new", label: `New (${count("new")})` },
            { value: "on_hold", label: `On hold (${count("on_hold")})` },
            { value: "confirmed", label: "Confirmed" },
            { value: "met", label: "Met" },
            { value: "engaged", label: "Engaged" },
            { value: "declined", label: "Declined" },
            { value: "cancelled", label: "Cancelled" },
          ]}
        />
      </div>
      <div className="mt-4">
        <Table head={["Client", "Lawyer", "When", "Office", "Status", ...(DESIGN_ONLY ? ["Conflict check"] : [])]}>
          {rows.map((b) => (
            <RowLink
              key={b.id}
              href={bookingHref(b)}
              cells={[
                <>
                  {b.clientName}
                  {b.company && <span className="block text-sm font-normal text-stone">{b.company}</span>}
                </>,
                <span key="l" className="text-stone">{lawyerById(b.lawyerId)?.name}</span>,
                <span key="w" className="whitespace-nowrap text-stone">{fmtDayTime(b.start)}</span>,
                <span key="o" className="text-stone">{b.office}</span>,
                <BookingStatusPill key="s" status={b.status} />,
                ...(DESIGN_ONLY
                  ? [
                      <span key="c" className={cn("text-stone", b.conflict.state === "flagged" && "text-danger")}>
                        {conflictLabel(b)}
                      </span>,
                    ]
                  : []),
              ]}
            />
          ))}
          {!rows.length && <EmptyRow colSpan={6}>No bookings match.</EmptyRow>}
        </Table>
      </div>
      <p className="mt-4 text-center text-sm text-stone">
        Showing {rows.length} of {bookings.length}. Export gives a spreadsheet of every booking.
      </p>
    </div>
  );
}
