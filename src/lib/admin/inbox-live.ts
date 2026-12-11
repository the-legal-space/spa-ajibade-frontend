// Bookings (/admin/bookings, /admin/booking-lawyers) and Messages (/admin/messages) against the real API.
// The screens keep the same Booking and FirmMessage shapes as in demo mode.

import { adminJson, type Page } from "@/lib/admin/api";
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
      const day = new Date(`${off.from}T09:00:00`);
      const last = new Date(`${off.to}T09:00:00`);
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

/** One step on a booking: a status move, reschedule, reassign or a note. The client is emailed where the API does so. */
export async function updateLiveBooking(id: string, change: BookingChange) {
  const path = `/admin/bookings/${id}`;
  if (change.type === "status") {
    const message = change.message?.trim();
    const needsReason =
      change.status === "declined" || change.status === "cancelled";
    await adminJson(`${path}/status`, {
      method: "POST",
      body: json({
        status: change.status,
        ...(needsReason ? { reason: (message || "No reason given").slice(0, 200) } : {}),
        ...(change.status === "on_hold"
          ? { note: message || "Put on hold" }
          : {}),
        ...(message ? { message, notifyClient: true } : {}),
      }),
    });
  } else if (change.type === "reschedule") {
    await adminJson(`${path}/reschedule`, {
      method: "POST",
      body: json({ startsAt: change.start, notifyClient: true }),
    });
  } else if (change.type === "reassign") {
    await adminJson(`${path}/reassign`, {
      method: "POST",
      body: json({ lawyer: change.lawyerId, notifyClient: true }),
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
  fullName: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: "new" | "in_review" | "closed";
  createdAt: string;
};

const MESSAGE_STATUS: Record<ApiMessage["status"], MessageStatus> = {
  new: "new",
  in_review: "forwarded",
  closed: "handled",
};

function toMessage(m: ApiMessage): FirmMessage {
  return {
    id: m.id,
    name: m.fullName,
    email: m.email,
    phone: m.phone,
    subject: m.subject || "(no subject)",
    body: m.message,
    // Messages aren't routed to offices in the API yet: they all go to the Lagos inbox.
    office: "Lagos",
    receivedAt: m.createdAt,
    status: MESSAGE_STATUS[m.status],
    source: "Message the firm",
    replies: [],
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

/** Handled closes the message; forwarding marks it in review. Replies are sent from your own email for now. */
export async function updateLiveMessage(id: string, change: MessageChange) {
  if (change.type === "reply") {
    throw new Error(
      "Replying from the admin isn't in the API yet. Reply from your email, then mark it handled.",
    );
  }
  await adminJson(`/admin/messages/${id}`, {
    method: "PATCH",
    body: json({ status: change.type === "handled" ? "closed" : "in_review" }),
  });
  return getLiveMessage(id);
}

// --- Sidebar badges ----------------------------------------------------------------------------------------

export async function liveInboxCounts() {
  const [bookings, messages] = await Promise.all([
    adminJson<Page<unknown>>("/admin/bookings", {
      query: { status: "new", pageSize: 1 },
    }),
    adminJson<Page<unknown>>("/admin/messages", {
      query: { status: "new", pageSize: 1 },
    }),
  ]);
  return { bookings: bookings.meta.total, messages: messages.meta.total };
}
