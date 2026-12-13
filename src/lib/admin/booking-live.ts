// "Discuss a Mandate" booking settings against the real API: the bookable lawyers and their hours
// (/admin/booking-lawyers), and the meeting rules and emails (/admin/booking-settings). Both apply at once.

import { API_BASE_URL } from "@/lib/env";
import { adminJson } from "@/lib/admin/api";
import {
  WEEKDAYS,
  type Bookable,
  type EmailTemplate,
  type Hours,
  type MeetingRules,
  type PersonOption,
  type Reminders,
  type TimeOff,
} from "@/lib/admin/content";
import { OFFICES } from "@/lib/admin/data";
import { officeIdByName } from "@/lib/admin/inbox-live";

const json = (body: unknown) => JSON.stringify(body);

async function publicList<T>(path: string) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${API_BASE_URL}${path}?page=${page}&pageSize=50`);
    if (!res.ok) throw new Error("Couldn't load the list. Try again.");
    const { data, meta } = (await res.json()) as {
      data: T[];
      meta?: { totalPages: number };
    };
    all.push(...data);
    if (page >= (meta?.totalPages ?? 1)) return all;
  }
}

// --- Lawyers -----------------------------------------------------------------------------------------------

type Window = { day: string; start: string; end: string };
type ApiLawyer = {
  id: string;
  person: { displayName: string; roleLabel: string } | null;
  office: { id: string; name: string } | null;
  meetingModes: ("teams" | "in_person")[];
  weeklyHours: Window[];
  bookable: boolean;
  timeOff: { id: string; from: string; to: string; type: string }[];
};

const LAWYERS = "/admin/booking-lawyers";
const dayKey = (day: string) => day.slice(0, 3).toLowerCase();
const DEFAULT_HOURS = { from: "10:00", to: "15:00" };

// The record each lawyer came from, so hours this screen doesn't show (weekends, split days) are kept.
const lawyerDocs = new Map<string, ApiLawyer>();

function toBookable(l: ApiLawyer): Bookable {
  lawyerDocs.set(l.id, l);
  return {
    id: l.id,
    name: l.person?.displayName ?? "Unnamed lawyer",
    role: l.person?.roleLabel ?? "",
    office: OFFICES.find((o) => o === l.office?.name) ?? "Lagos",
    hours: WEEKDAYS.map((day) => {
      const window = l.weeklyHours.find((w) => w.day === dayKey(day));
      return {
        day,
        from: window?.start ?? DEFAULT_HOURS.from,
        to: window?.end ?? DEFAULT_HOURS.to,
        off: !window,
      };
    }),
    timeOff: l.timeOff.map((t) => ({
      id: t.id,
      from: t.from,
      to: t.to,
      type: (t.type.charAt(0).toUpperCase() +
        t.type.slice(1)) as TimeOff["type"],
    })),
    teams: l.meetingModes.includes("teams"),
    inPerson: l.meetingModes.includes("in_person"),
    bookable: l.bookable,
  };
}

/** The screen's hours back as API windows. A day nobody touched keeps all its windows. */
function toWindows(hours: Hours[], before: Window[]) {
  const shown = WEEKDAYS.map(dayKey);
  const windows = before.filter((w) => !shown.includes(w.day));
  for (const h of hours) {
    const old = before.filter((w) => w.day === dayKey(h.day));
    const same = old[0]?.start === h.from && old[0]?.end === h.to;
    if (h.off) continue;
    if (same) windows.push(...old);
    else windows.push({ day: dayKey(h.day), start: h.from, end: h.to });
  }
  return windows;
}

export async function saveLiveBookable(l: Bookable) {
  const existing = lawyerDocs.get(l.id);
  const body = {
    office: await officeIdByName(l.office),
    meetingModes: [
      ...(l.teams ? ["teams"] : []),
      ...(l.inPerson ? ["in_person"] : []),
    ],
    weeklyHours: toWindows(l.hours, existing?.weeklyHours ?? []),
    bookable: l.bookable,
  };
  const { data } = existing
    ? await adminJson<{ data: ApiLawyer }>(`${LAWYERS}/${l.id}`, {
        method: "PUT",
        body: json(body),
      })
    : await adminJson<{ data: ApiLawyer }>(LAWYERS, {
        method: "POST",
        body: json({ ...body, person: l.personId }),
      });
  return toBookable(data);
}

/** Adds time off. `affected` is how many bookings the lawyer already has then, for the firm to move. */
export async function addLiveTimeOff(lawyerId: string, t: TimeOff) {
  const { data, meta } = await adminJson<{
    data: ApiLawyer;
    meta: { affected: unknown[] };
  }>(`${LAWYERS}/${lawyerId}/time-off`, {
    method: "POST",
    body: json({ from: t.from, to: t.to, type: t.type.toLowerCase() }),
  });
  return { lawyer: toBookable(data), affected: meta.affected.length };
}

/** Everyone in Our People who isn't in bookings yet. */
export async function listLivePeopleToAdd(): Promise<PersonOption[]> {
  const people = await publicList<{
    id: string;
    displayName: string;
    roleLabel: string;
  }>("/people");
  const added = [...lawyerDocs.values()].map((l) => l.person?.displayName);
  return people
    .filter((p) => !added.includes(p.displayName))
    .map((p) => ({ id: p.id, name: p.displayName, role: p.roleLabel }));
}

// --- Rules and emails --------------------------------------------------------------------------------------

type ApiEmail = { subject: string; body: string };
type ApiSettings = {
  meetingMinutes: 30 | 45 | 60;
  gapMinutes: number;
  horizonWeeks: number;
  earliest: string;
  publicHolidays: string[];
  confirmationMessage: string;
  remindDayBefore: boolean;
  attachIcs: boolean;
  replyTo: string | null;
  emails: Record<"received" | "confirmed" | "lawyerNew" | "reminder", ApiEmail>;
};

const SETTINGS = "/admin/booking-settings";

const EARLIEST: Record<string, string> = {
  same_day: "Same day",
  next_day: "Next day",
  next_working_day: "Next working day",
};

async function getSettings() {
  const { data } = await adminJson<{ data: ApiSettings }>(SETTINGS, {
    fresh: true,
  });
  return data;
}

/** The API saves the settings whole, so each tab's save starts from what is there now. */
async function changeSettings(change: (s: ApiSettings) => void) {
  const settings = await getSettings();
  change(settings);
  const { data } = await adminJson<{ data: ApiSettings }>(SETTINGS, {
    method: "PUT",
    body: json(settings),
  });
  return data;
}

function toRules(s: ApiSettings): MeetingRules {
  return {
    minutes: s.meetingMinutes,
    gap: s.gapMinutes,
    weeksAhead: s.horizonWeeks,
    earliest: EARLIEST[s.earliest] ?? "Next working day",
    holidays: s.publicHolidays,
  };
}

function toEmails(s: ApiSettings): EmailTemplate[] {
  return [
    {
      id: "onscreen",
      name: "On-screen confirmation",
      when: s.confirmationMessage,
      subject: "",
      body: s.confirmationMessage,
    },
    {
      id: "received",
      name: "Client: booking received",
      when: "Sent at once",
      ...s.emails.received,
    },
    {
      id: "confirmed",
      name: "Client: booking confirmed",
      when: "Sent when you confirm",
      ...s.emails.confirmed,
      ics: s.attachIcs,
    },
    {
      id: "lawyerNew",
      name: "Lawyer: new booking",
      when: "Sent at once",
      ...s.emails.lawyerNew,
    },
    {
      id: "reminder",
      name: "Client: reminder",
      when: s.remindDayBefore ? "The day before" : "Off",
      ...s.emails.reminder,
    },
  ];
}

const toReminders = (s: ApiSettings): Reminders => ({
  email: s.remindDayBefore,
  replyTo: s.replyTo ?? "",
  teams: false,
  zoom: false,
  sms: false,
  whatsapp: false,
});

export async function getLiveBookingSettings() {
  const [{ data: lawyers }, settings] = await Promise.all([
    adminJson<{ data: ApiLawyer[] }>(LAWYERS, { fresh: true }),
    getSettings(),
  ]);
  return {
    lawyers: lawyers.map(toBookable),
    rules: toRules(settings),
    emails: toEmails(settings),
    reminders: toReminders(settings),
  };
}

export async function saveLiveRules(r: MeetingRules) {
  const saved = await changeSettings((s) => {
    s.meetingMinutes = r.minutes;
    s.gapMinutes = r.gap;
    s.horizonWeeks = r.weeksAhead;
    s.earliest =
      Object.entries(EARLIEST).find(([, label]) => label === r.earliest)?.[0] ??
      s.earliest;
    s.publicHolidays = [...r.holidays].sort();
  });
  return toRules(saved);
}

export async function saveLiveEmail(e: EmailTemplate) {
  const saved = await changeSettings((s) => {
    if (e.id === "onscreen") {
      s.confirmationMessage = e.body.trim();
      return;
    }
    const key = e.id as keyof ApiSettings["emails"];
    s.emails[key] = { subject: e.subject, body: e.body };
    if (e.ics !== undefined) s.attachIcs = e.ics;
  });
  return toEmails(saved).find((x) => x.id === e.id) ?? e;
}

export async function saveLiveReminders(r: Reminders) {
  return toReminders(
    await changeSettings((s) => {
      s.remindDayBefore = r.email;
      s.replyTo = r.replyTo.trim() || null;
    }),
  );
}
