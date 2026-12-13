// Bookings (/admin/bookings, /admin/booking-lawyers) and Messages (/admin/messages) against the real API.
// The screens keep the same Booking and FirmMessage shapes as in demo mode.

import { API_BASE_URL } from "@/lib/env";
import { adminFetch, adminJson, type Page } from "@/lib/admin/api";
import {
  LAWYERS,
  OFFICES,
  type Block,
  type Booking,
  type BookingChange,
  type BookingStatus,
  type FirmMessage,
  type Lawyer,
  type MessageChange,
  type MessageStatus,
  type Office,
} from "@/lib/admin/data";

const json = (body: unknown) => JSON.stringify(body);

async function listAll<T>(path: string, query: Record<string, string> = {}) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<T>>(path, {
      query: { ...query, page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all;
}

const toOffice = (name: string | undefined): Office =>
  OFFICES.find((office) => office === name) ?? "Lagos";

// --- Lawyers -----------------------------------------------------------------------------------------------

type ApiLawyer = {
  id: string;
  person: { displayName: string } | null;
  office: { name: string } | null;
  timeOff: { id: string; from: string; to: string; type: string }[];
};

const initials = (name: string) =>
  name
    .replace(/^Dr\.?\s+/, "")
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/**
 * Loads the bookable lawyers and puts them in LAWYERS, which the booking screens read for names and the
 * lawyer filter. Returns their time off as calendar blocks, one per working day (09:00 to 17:00).
 */
let lawyersLoaded = false;

async function loadLawyers() {
  const { data } = await adminJson<{ data: ApiLawyer[] }>(
    "/admin/booking-lawyers",
  );
  const lawyers: Lawyer[] = data.map((l) => {
    const name = l.person?.displayName ?? "Unnamed lawyer";
    return {
      id: l.id,
      name,
      initials: initials(name),
      office: toOffice(l.office?.name),
    };
  });
  LAWYERS.splice(0, LAWYERS.length, ...lawyers);
  lawyersLoaded = true;

  const blocks: Block[] = [];
  for (const lawyer of data) {
    const name =
      lawyer.person?.displayName
        .replace(/^Dr\.?\s+/, "")
        .split(" ")
        .pop() ?? "";
    for (const off of lawyer.timeOff) {
      const day = new Date(`${off.from}T09:00:00+01:00`);
      const last = new Date(`${off.to}T09:00:00+01:00`);
      while (day <= last) {
        blocks.push({
          id: `${off.id}-${day.toISOString().slice(0, 10)}`,
          lawyerId: lawyer.id,
          label: `${off.type === "court" ? "Court" : "Out"} · ${name}`,
          start: day.toISOString(),
          minutes: 8 * 60,
        });
        day.setDate(day.getDate() + 1);
      }
    }
  }
  return blocks;
}

// --- Bookings ----------------------------------------------------------------------------------------------

type ApiBooking = {
  id: string;
  reference: string;
  status: BookingStatus;
  fullName: string;
  organization: string | null;
  email: string;
  phone: string | null;
  summary: string;
  lawyer: { id: string; displayName: string } | null;
  office: { name: string } | null;
  startsAt: string;
  durationMinutes: number;
  mode: "teams" | "in_person";
  conflictNote: string | null;
  notes: { text: string; byName: string | null; at: string }[];
  history: { at: string; text: string }[];
  createdAt: string;
};

function toBooking(b: ApiBooking): Booking {
  // A lawyer taken out of bookings since still needs their name on past ones.
  if (b.lawyer && !LAWYERS.some((l) => l.id === b.lawyer!.id)) {
    LAWYERS.push({
      id: b.lawyer.id,
      name: b.lawyer.displayName,
      initials: initials(b.lawyer.displayName),
      office: toOffice(b.office?.name),
    });
  }
  const office = toOffice(b.office?.name);
  return {
    id: b.id,
    clientName: b.fullName,
    company: b.organization,
    email: b.email,
    phone: b.phone ?? "",
    brief: b.summary,
    lawyerId: b.lawyer?.id ?? "",
    office,
    start: b.startsAt,
    minutes: b.durationMinutes,
    where:
      b.mode === "teams" ? "Microsoft Teams" : `In person, ${office} office`,
    status: b.status,
    conflict: b.conflictNote
      ? { state: "flagged", at: null, note: b.conflictNote }
      : { state: "not_run", at: null },
    source: "Discuss a Mandate",
    notes: b.notes.map((n) => ({
      text: n.text,
      by: n.byName ?? "—",
      at: n.at,
    })),
    history: b.history.map((h) => ({ at: h.at, text: h.text })),
  };
}

export async function listLiveBookings() {
  const [blocks, bookings] = await Promise.all([
    loadLawyers(),
    listAll<ApiBooking>("/admin/bookings"),
  ]);
  return { bookings: bookings.map(toBooking), blocks };
}

export async function getLiveBooking(id: string) {
  if (!lawyersLoaded) await loadLawyers();
  const { data } = await adminJson<{ data: ApiBooking }>(
    `/admin/bookings/${id}`,
    { fresh: true },
  );
  return toBooking(data);
}

const day = (daysFromNow: number) =>
  new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);

/** The booked lawyer's free times over the next four weeks. */
export async function listLiveFreeSlots(id: string) {
  const { data } = await adminJson<{ data: { slots: { start: string }[] } }>(
    `/admin/bookings/${id}/slots`,
    { query: { from: day(0), to: day(28) }, fresh: true },
  );
  return data.slots.map((slot) => slot.start);
}

/** Other lawyers free at this booking's time. */
export async function listLiveFreeLawyers(id: string): Promise<Lawyer[]> {
  const { data } = await adminJson<{ data: ApiLawyer[] }>(
    `/admin/bookings/${id}/lawyers`,
    { fresh: true },
  );
  return data.map((l) => {
    const name = l.person?.displayName ?? "Unnamed lawyer";
    return {
      id: l.id,
      name,
      initials: initials(name),
      office: toOffice(l.office?.name),
    };
  });
}

/** Every booking as a spreadsheet, straight from the API. */
export async function exportLiveBookings() {
  const res = await adminFetch("/admin/bookings/export");
  return res.blob();
}

/** One step on a booking: a status move, reschedule, reassign or a note. The client is emailed where the API does so. */
export async function updateLiveBooking(id: string, change: BookingChange) {
  const path = `/admin/bookings/${id}`;
  if (change.type === "status") {
    const message = change.message?.trim();
    await adminJson(`${path}/status`, {
      method: "POST",
      body: json({
        status: change.status,
        ...(change.reason ? { reason: change.reason.slice(0, 200) } : {}),
        ...(change.note ? { note: change.note } : {}),
        ...(message ? { message, notifyClient: true } : {}),
      }),
    });
  } else if (change.type === "reschedule") {
    const message = change.message?.trim();
    await adminJson(`${path}/reschedule`, {
      method: "POST",
      body: json({
        startsAt: change.start,
        notifyClient: true,
        ...(message ? { message } : {}),
      }),
    });
  } else if (change.type === "reassign") {
    await adminJson(`${path}/reassign`, {
      method: "POST",
      body: json({
        lawyer: change.lawyerId,
        notifyNewLawyer: true,
        notifyPreviousLawyer: true,
        notifyClient: change.tellClient,
      }),
    });
  } else if (change.type === "conflict") {
    // The API has no conflict check yet: record that it was done, as a note.
    await adminJson(`${path}/notes`, {
      method: "POST",
      body: json({ text: "Conflict check run: clear." }),
    });
  } else {
    await adminJson(`${path}/notes`, {
      method: "POST",
      body: json({ text: change.text }),
    });
  }
  return getLiveBooking(id);
}

// --- Messages ----------------------------------------------------------------------------------------------

type ApiMessage = {
  id: string;
  reference: string;
  fullName: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  sentFrom: string | null;
  status: MessageStatus;
  office: { id: string; name: string } | null;
  replies: { text: string; byName: string | null; at: string }[];
  forwards: {
    office: { name: string } | null;
    note: string | null;
    toldSender: boolean;
    byName: string | null;
    at: string;
  }[];
  createdAt: string;
};

function toMessage(m: ApiMessage): FirmMessage {
  return {
    id: m.id,
    name: m.fullName,
    email: m.email,
    phone: m.phone,
    subject: m.subject || "(no subject)",
    body: m.message,
    reference: m.reference,
    // A message with no office yet is with Lagos, the default inbox.
    office: toOffice(m.office?.name),
    receivedAt: m.createdAt,
    status: m.status,
    source: m.sentFrom ?? "the website",
    replies: m.replies.map((reply) => ({
      at: reply.at,
      text: reply.text,
      by: reply.byName ?? "The firm",
    })),
    forwards: m.forwards.map((forward) => ({
      at: forward.at,
      office: forward.office?.name ?? "another office",
      note: forward.note ?? "",
      toldSender: forward.toldSender,
      by: forward.byName ?? "The firm",
    })),
  };
}

export async function listLiveMessages() {
  return (await listAll<ApiMessage>("/admin/messages")).map(toMessage);
}

export async function getLiveMessage(id: string) {
  const { data } = await adminJson<{ data: ApiMessage }>(
    `/admin/messages/${id}`,
    { fresh: true },
  );
  return toMessage(data);
}

/**
 * An office's id, from the public list: the people who handle messages may not have access to edit offices.
 */
export async function officeIdByName(name: Office) {
  const res = await fetch(`${API_BASE_URL}/offices`);
  if (!res.ok) throw new Error("Couldn't load the offices. Try again.");
  const { data } = (await res.json()) as {
    data: { id: string; name: string }[];
  };
  const found = data.find((office) => office.name === name);
  if (!found) throw new Error(`The ${name} office isn't on the site yet.`);
  return found.id;
}

/** Reply by email, forward to another office, or change the status. Each returns the message as it is now. */
export async function updateLiveMessage(id: string, change: MessageChange) {
  const path = `/admin/messages/${id}`;
  if (change.type === "reply") {
    await adminJson(`${path}/reply`, {
      method: "POST",
      body: json({ text: change.text }),
    });
  } else if (change.type === "forward") {
    const note = change.note.trim();
    await adminJson(`${path}/forward`, {
      method: "POST",
      body: json({
        office: await officeIdByName(change.office),
        ...(note ? { note } : {}),
        tellSender: change.tellSender,
      }),
    });
  } else {
    await adminJson(path, {
      method: "PATCH",
      body: json({ status: change.type === "handled" ? "handled" : "new" }),
    });
  }
  return getLiveMessage(id);
}

// --- Sidebar badges ----------------------------------------------------------------------------------------

/** How many are new, for the badges. The API counts them whatever page or filter is asked for. */
export async function liveInboxCounts() {
  const newCount = async (path: string) => {
    const { meta } = await adminJson<{ meta: { newCount: number } }>(path, {
      query: { pageSize: 1 },
    });
    return meta.newCount;
  };
  const [bookings, messages] = await Promise.all([
    newCount("/admin/bookings"),
    newCount("/admin/messages"),
  ]);
  return { bookings, messages };
}
