"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_LABEL,
  LAWYERS,
  getBooking,
  lawyerById,
  updateBooking,
  type Booking,
  type BookingChange,
  type BookingStatus,
} from "@/lib/admin/data";
import {
  BackLink,
  Button,
  Dialog,
  Field,
  InfoCard,
  LoadState,
  errorText,
  fmtDayTime,
  fmtReceived,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";
import { BookingStatusPill } from "@/components/admin/bookings";

const STEPS: BookingStatus[] = ["new", "confirmed", "met", "engaged", "declined"];

type Action = "reschedule" | "reassign" | "decline" | "cancel" | null;

/** One booking: the client's brief, contact details, meeting, conflict check, notes and history. */
export function BookingDetail() {
  const id = useSearchParams().get("id") ?? "";
  const { data: booking, setData, error, loading, reload } = useAsync(() => getBooking(id), [id]);
  const [action, setAction] = useState<Action>(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();

  async function apply(change: BookingChange, done: string) {
    setBusy(true);
    try {
      setData(await updateBooking(id, change));
      setAction(null);
      showToast(done);
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!booking) {
    return (
      <div>
        <BackLink href="/admin/bookings/">Bookings</BackLink>
        <LoadState loading={loading} error={error} onRetry={reload} label="the booking" />
        {!loading && !error && <p className="mt-6 text-sm text-stone">That booking wasn&apos;t found. It may have been removed.</p>}
      </div>
    );
  }

  const lawyer = lawyerById(booking.lawyerId);
  const open = booking.status === "new" || booking.status === "confirmed";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
        <BackLink href="/admin/bookings/">Bookings</BackLink>
        <div className="flex flex-wrap gap-2">
          {open && (
            <Button variant="ghost" onClick={() => setAction("cancel")}>
              Cancel
            </Button>
          )}
          <Button onClick={() => setAction("reassign")} disabled={busy}>
            Reassign
          </Button>
          <Button onClick={() => setAction("reschedule")} disabled={busy || !open}>
            Reschedule
          </Button>
          {booking.status === "new" && (
            <Button variant="primary" disabled={busy} onClick={() => apply({ type: "status", status: "confirmed" }, "Booking confirmed. The client was emailed.")}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Confirm
            </Button>
          )}
          {booking.status === "confirmed" && (
            <Button variant="primary" disabled={busy} onClick={() => apply({ type: "status", status: "met" }, "Marked as met.")}>
              Mark as met
            </Button>
          )}
          {booking.status === "met" && (
            <Button variant="primary" disabled={busy} onClick={() => apply({ type: "status", status: "engaged" }, "Moved to Engaged.")}>
              Move to Engaged
            </Button>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="space-y-6">
          <div>
            <p className="flex items-center gap-2 text-sm text-stone">
              <BookingStatusPill status={booking.status} /> · {booking.office} office
            </p>
            <h1 className="mt-2 text-[28px] font-semibold leading-tight">
              {booking.clientName}
              {booking.company && ` · ${booking.company}`}
            </h1>
            <p className="mt-1 text-[15px] text-stone">
              {fmtDayTime(booking.start)} · {booking.minutes} min · {booking.where}
            </p>
          </div>

          <ol className="flex overflow-x-auto rounded-lg border border-black/10 bg-white text-sm" aria-label="Status">
            {STEPS.map((s) => (
              <li
                key={s}
                aria-current={booking.status === s ? "step" : undefined}
                className={cn("flex-1 whitespace-nowrap border-r border-black/10 px-3 py-2 text-center last:border-0", booking.status === s ? "bg-ink text-white" : "text-stone")}
              >
                {BOOKING_STATUS_LABEL[s]}
              </li>
            ))}
          </ol>

          <section>
            <h2 className="mb-2 text-sm font-semibold">Their brief</h2>
            <p className="rounded-xl border border-black/10 bg-white p-4 text-[15px] leading-6">{booking.brief}</p>
          </section>

          <InfoCard
            title="Client"
            rows={[
              ["Name", booking.clientName],
              ["Company", booking.company ?? "None given"],
              ["Email", <a key="e" href={`mailto:${booking.email}`} className="hover:underline">{booking.email}</a>],
              ["Phone", <a key="p" href={`tel:${booking.phone.replace(/\s/g, "")}`} className="hover:underline">{booking.phone}</a>],
            ]}
          />

          <section>
            <h2 className="mb-2 text-sm font-semibold">History</h2>
            <ol className="divide-y divide-black/[0.06] rounded-xl border border-black/10 bg-white">
              {[...booking.history].reverse().map((h, i) => (
                <li key={i} className="flex gap-4 px-4 py-3 text-sm">
                  <span className="w-28 shrink-0 text-stone">{fmtReceived(h.at)}</span>
                  <span>{h.text === "Booked through Discuss a Mandate" ? `Booked through Discuss a Mandate on ${booking.source}` : h.text}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-6">
          <InfoCard title="Meeting">
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-8 items-center justify-center rounded-full bg-card-blue text-xs font-medium text-white">{lawyer?.initials}</span>
              <span className="font-medium">{lawyer?.name}</span>
              <span className="text-sm text-stone">Booked lawyer</span>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3 text-[15px]">
              <span>When</span>
              <span className="text-stone">{fmtDayTime(booking.start)}</span>
            </div>
            <div className="flex justify-between gap-4 px-4 py-3 text-[15px]">
              <span>Where</span>
              <span className="text-right text-stone">{booking.where} · link sent on confirmation</span>
            </div>
          </InfoCard>

          <div>
            <InfoCard title="Conflict check">
              <div className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                <span>Result</span>
                <span className={cn("text-right text-stone", booking.conflict.state === "flagged" && "text-danger")}>
                  {booking.conflict.state === "not_run"
                    ? "Not run yet"
                    : booking.conflict.state === "clear"
                      ? `Clear · run ${fmtReceived(booking.conflict.at!)}`
                      : `Flagged · ${booking.conflict.note ?? ""}`}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => apply({ type: "conflict" }, "Conflict check run: clear.")}
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] hover:bg-black/[0.02]"
              >
                <Plus className="size-4" aria-hidden /> Run conflict check
              </button>
            </InfoCard>
            <p className="mt-2 text-xs text-stone">Searches the firm&apos;s matters for the client and the other side.</p>
          </div>

          <Notes booking={booking} busy={busy} onAdd={(text) => apply({ type: "note", text }, "Note added.")} />

          {(booking.status === "new" || booking.status === "confirmed") && (
            <button type="button" onClick={() => setAction("decline")} className="text-sm font-medium text-danger hover:underline">
              Decline this booking
            </button>
          )}
        </div>
      </div>

      {action === "reschedule" && <RescheduleDialog booking={booking} busy={busy} onClose={() => setAction(null)} onSave={(start) => apply({ type: "reschedule", start }, "Moved. The client was told the new time.")} />}
      {action === "reassign" && <ReassignDialog booking={booking} busy={busy} onClose={() => setAction(null)} onSave={(lawyerId) => apply({ type: "reassign", lawyerId }, `Reassigned to ${lawyerById(lawyerId)?.name}.`)} />}
      {(action === "decline" || action === "cancel") && (
        <ReasonDialog
          kind={action}
          busy={busy}
          onClose={() => setAction(null)}
          onSave={(message) =>
            apply(
              { type: "status", status: action === "decline" ? "declined" : "cancelled", message },
              action === "decline" ? "Declined. The client was sent your message." : "Cancelled. The client was told.",
            )
          }
        />
      )}
      {toast}
    </div>
  );
}

function Notes({ booking, busy, onAdd }: { booking: Booking; busy: boolean; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold">Internal notes</h2>
      <div className="divide-y divide-black/[0.06] rounded-xl border border-black/10 bg-white">
        {booking.notes.map((n, i) => (
          <p key={i} className="px-4 py-3 text-[15px]">
            <span className="font-medium">{n.text}</span> <span className="text-sm text-stone">{n.by} · {fmtReceived(n.at)}</span>
          </p>
        ))}
        <form
          className="px-4 py-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            onAdd(text.trim());
            setText("");
          }}
        >
          <label htmlFor="booking-note" className="text-sm text-stone">
            Add a note
          </label>
          <div className="mt-1 flex gap-2">
            <input id="booking-note" value={text} onChange={(e) => setText(e.target.value)} placeholder="Only the firm sees notes" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
            {text.trim() && (
              <Button type="submit" className="h-8 px-3 text-sm" disabled={busy}>
                Add
              </Button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}

/** Free 30-minute slots over the next two weeks, weekdays 09:00 to 17:00, for the booked lawyer. */
function freeSlots(from: string) {
  const out: string[] = [];
  const d = new Date();
  d.setMinutes(0, 0, 0);
  for (let day = 1; out.length < 12 && day < 15; day++) {
    const x = new Date(d);
    x.setDate(d.getDate() + day);
    if (x.getDay() === 0 || x.getDay() === 6) continue;
    for (const h of [10, 12, 15]) {
      x.setHours(h, 0, 0, 0);
      if (x.toISOString() !== from) out.push(x.toISOString());
    }
  }
  return out;
}

function RescheduleDialog({ booking, busy, onClose, onSave }: { booking: Booking; busy: boolean; onClose: () => void; onSave: (start: string) => void }) {
  const slots = freeSlots(booking.start);
  const [pick, setPick] = useState(slots[0]);
  return (
    <Dialog
      title="Pick a free slot"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !pick} onClick={() => pick && onSave(pick)}>
            Move and tell the client
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">Free times for {lawyerById(booking.lawyerId)?.name}. The client gets an email with the new time.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {slots.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setPick(s)}
            aria-pressed={pick === s}
            className={cn("rounded-lg border px-3 py-2 text-left text-sm hover:border-ink/40", pick === s ? "border-ink bg-ink text-white" : "border-black/15")}
          >
            {fmtDayTime(s)}
          </button>
        ))}
      </div>
    </Dialog>
  );
}

function ReassignDialog({ booking, busy, onClose, onSave }: { booking: Booking; busy: boolean; onClose: () => void; onSave: (lawyerId: string) => void }) {
  const others = LAWYERS.filter((l) => l.id !== booking.lawyerId);
  const [pick, setPick] = useState(others[0]?.id);
  return (
    <Dialog
      title="Pick a free lawyer"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !pick} onClick={() => pick && onSave(pick)}>
            Reassign
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">Lawyers free at {fmtDayTime(booking.start)}. They get the booking by email.</p>
      <div className="mt-4 space-y-2">
        {others.map((l) => (
          <label key={l.id} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 hover:border-ink/40", pick === l.id ? "border-ink" : "border-black/15")}>
            <input type="radio" name="lawyer" checked={pick === l.id} onChange={() => setPick(l.id)} />
            <span className="font-medium">{l.name}</span>
            <span className="ml-auto text-sm text-stone">{l.office}</span>
          </label>
        ))}
      </div>
    </Dialog>
  );
}

function ReasonDialog({ kind, busy, onClose, onSave }: { kind: "decline" | "cancel"; busy: boolean; onClose: () => void; onSave: (message: string) => void }) {
  const [reason, setReason] = useState(kind === "decline" ? "Outside our practice areas" : "The client asked to cancel");
  const [message, setMessage] = useState(
    kind === "decline"
      ? "Thank you for contacting SPA Ajibade & Co. We're unable to take on this matter, but we hope you find the right advice."
      : "Your meeting with SPA Ajibade & Co. has been cancelled. Book again any time from our website.",
  );
  const reasons =
    kind === "decline"
      ? ["Outside our practice areas", "Conflict of interest", "Not enough capacity", "Other"]
      : ["The client asked to cancel", "The lawyer is unavailable", "Duplicate booking", "Other"];
  return (
    <Dialog
      title={kind === "decline" ? "Decline the booking" : "Cancel the booking"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Back
          </Button>
          <Button variant="danger" disabled={busy || !message.trim()} onClick={() => onSave(`${reason}: ${message}`)}>
            {kind === "decline" ? "Decline and send" : "Cancel and send"}
          </Button>
        </>
      }
    >
      <Field label="Reason" hint="Only the firm sees this.">
        <select value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass}>
          {reasons.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </Field>
      <Field label="Message to the client">
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className="w-full rounded-lg border border-black/15 p-3 text-[15px] outline-none focus:border-ink" />
      </Field>
    </Dialog>
  );
}
