"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { BookableLawyer } from "@/lib/api/schemas";
import { fetchSlots, lagosDay, lagosTime } from "@/lib/discuss/api-booking";
import { getInitials, MONTH_NAMES } from "@/lib/discuss/staff";

export type MeetingMode = "teams" | "in_person";
type Slot = { start: string; end: string };

const MODE_LABELS: Record<string, string> = { teams: "Microsoft Teams", in_person: "In person" };
const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/**
 * "Book Time" against the CMS (A13): the free slots come from `GET /bookings/slots`, a month at a time
 * (the API allows 31 days per request). Times are UTC instants, shown and grouped by day in Lagos time.
 * Which days are bookable is the API's call: a day is available when it has a slot.
 */
export default function StepSlotSelect({
  lawyer,
  onBack,
  onConfirm,
  submitting,
  refreshKey = 0,
}: {
  lawyer: BookableLawyer;
  onBack: () => void;
  onConfirm: (slot: Slot, mode: MeetingMode) => void;
  submitting: boolean;
  /** Bumped when the chosen time was just taken (409): reload the slots and clear the choice. */
  refreshKey?: number;
}) {
  const today = lagosDay(new Date().toISOString());
  const [ty, tm] = today.split("-").map(Number) as [number, number];
  const [viewYear, setViewYear] = useState(ty);
  const [viewMonth, setViewMonth] = useState(tm - 1);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const modes = (lawyer.meetingModes.filter((m) => m === "teams" || m === "in_person") as MeetingMode[]).length
    ? (lawyer.meetingModes.filter((m) => m === "teams" || m === "in_person") as MeetingMode[])
    : (["teams"] as MeetingMode[]);
  const [mode, setMode] = useState<MeetingMode>(modes[0]!);

  useEffect(() => {
    setSelectedSlot(null);
    const first = dayKey(viewYear, viewMonth, 1);
    const last = dayKey(viewYear, viewMonth, new Date(viewYear, viewMonth + 1, 0).getDate());
    const from = first < today ? today : first;
    if (from > last) {
      setSlots([]);
      setStatus("ready");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    fetchSlots(lawyer.id, from, last, controller.signal)
      .then((data) => {
        setSlots(data.slots);
        setMinutes(data.meetingMinutes);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [lawyer.id, viewYear, viewMonth, today, refreshKey]);

  const byDay = useMemo(() => {
    const map = new Map<string, Slot[]>();
    for (const slot of slots) {
      const key = lagosDay(slot.start);
      map.set(key, [...(map.get(key) ?? []), slot]);
    }
    return map;
  }, [slots]);

  // A day picked earlier that no longer has slots (after a reload) is cleared.
  useEffect(() => {
    if (selectedDay && status === "ready" && !byDay.has(selectedDay)) setSelectedDay(null);
  }, [byDay, selectedDay, status]);

  const canGoBack = viewYear > ty || (viewYear === ty && viewMonth > tm - 1);
  const move = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDay(null);
  };

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: ReactNode[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(<div key={`empty-${i}`} className="cal-day empty" />);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = dayKey(viewYear, viewMonth, d);
    const avail = byDay.has(key);
    let cls = "cal-day";
    if (key < today) cls += " past";
    else if (avail) cls += " available";
    if (key === today) cls += " today";
    if (key === selectedDay) cls += " selected";
    cells.push(
      <div
        key={d}
        className={cls}
        role="gridcell"
        tabIndex={avail ? 0 : undefined}
        aria-label={`${MONTH_NAMES[viewMonth]} ${d}, ${viewYear}${avail ? " – available" : " – unavailable"}`}
        aria-selected={key === selectedDay}
        onClick={() => avail && (setSelectedDay(key), setSelectedSlot(null))}
        onKeyDown={(e) => {
          if (avail && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setSelectedDay(key);
            setSelectedSlot(null);
          }
        }}
      >
        {d}
      </div>,
    );
  }

  const daySlots = selectedDay ? (byDay.get(selectedDay) ?? []) : [];
  const dayLabel = selectedDay
    ? new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${selectedDay}T12:00:00Z`))
    : "";
  const { person } = lawyer;

  return (
    <section className="step-panel active" id="step-3" aria-labelledby="step3-title">
      <div className="step-header-row">
        <button className="btn-back" onClick={onBack} aria-label="Go back to staff selection">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>
      </div>

      <div className="booking-shell">
        <aside className="booking-info">
          <h2 className="booking-title" id="step3-title">
            Schedule a Call
          </h2>
          <div className="booking-staff">
            <div className="booking-avatar">
              {person.photo?.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- a 40px avatar from the CMS
                <img src={person.photo.url} alt="" />
              ) : (
                getInitials(person.displayName)
              )}
            </div>
            <div>
              <div className="booking-staff-name">{person.displayName}</div>
              <div className="booking-staff-role">{person.roleLabel}</div>
            </div>
          </div>

          <ul className="booking-meta">
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
              <span>{minutes ?? 30} minutes</span>
            </li>
            <li>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20M12 2a15.3 15.3 0 0 0 0 20" />
              </svg>
              <span>Lagos time (GMT+01)</span>
            </li>
          </ul>

          <div className="booking-modes">
            <div className="summary-label">How you would like to meet</div>
            <div className="mode-options" role="radiogroup" aria-label="Meeting type">
              {modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  className={`slot-btn${mode === m ? " selected" : ""}`}
                  onClick={() => setMode(m)}
                >
                  {MODE_LABELS[m] ?? m}
                  {m === "in_person" && lawyer.office ? `, ${lawyer.office.name}` : ""}
                </button>
              ))}
            </div>
          </div>

          {selectedSlot ? (
            <div className="booking-selected-summary" id="booking-summary">
              <div className="summary-label">Selected time</div>
              <div className="summary-value">
                {dayLabel}, {lagosTime(selectedSlot.start)}
              </div>
            </div>
          ) : null}
        </aside>

        <div className="booking-divider" />

        <div className="booking-calendar" id="booking-calendar">
          <div className="cal-header">
            <span className="cal-month-label" id="cal-month-label">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <div className="cal-nav">
              <button className="cal-nav-btn" onClick={() => move(-1)} disabled={!canGoBack} aria-label="Previous month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <button className="cal-nav-btn" onClick={() => move(1)} aria-label="Next month">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
          <div className="cal-weekdays" aria-hidden="true">
            <span>SU</span>
            <span>MO</span>
            <span>TU</span>
            <span>WE</span>
            <span>TH</span>
            <span>FR</span>
            <span>SA</span>
          </div>
          <div className="cal-grid" id="cal-grid" role="grid" aria-label="Select a date" aria-busy={status === "loading"}>
            {cells}
          </div>
          {status === "error" ? (
            <p className="slots-empty" role="alert">
              We couldn&apos;t load the available times. Please try again shortly.
            </p>
          ) : status === "ready" && slots.length === 0 ? (
            <p className="slots-empty" role="status">
              No times are open this month. Try the next month.
            </p>
          ) : null}
        </div>

        {selectedDay ? (
          <>
            <div className="booking-divider" id="slots-divider" />
            <div className="booking-slots" id="booking-slots">
              <div className="slots-date-label" id="slots-date-label">
                {dayLabel}
              </div>
              <div className="slots-list" id="slots-list" role="list">
                {daySlots.map((slot) => {
                  const label = lagosTime(slot.start);
                  const isSel = selectedSlot?.start === slot.start;
                  return (
                    <button
                      key={slot.start}
                      className={`slot-btn${isSel ? " selected" : ""}`}
                      onClick={() => setSelectedSlot(slot)}
                      aria-pressed={isSel}
                      aria-label={`Book at ${label}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}
      </div>

      {selectedSlot ? (
        <div className="form-actions" id="confirm-actions" style={{ marginTop: 24 }}>
          <button className="btn-primary" id="confirm-booking" disabled={submitting} onClick={() => onConfirm(selectedSlot, mode)}>
            {submitting ? "Sending…" : "Confirm Booking"}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      ) : null}
    </section>
  );
}
