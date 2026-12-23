// Messages (/admin/messages) against the real API. The screens keep the same FirmMessage shape as in demo mode.

import { API_BASE_URL } from "@/lib/env";
import { adminJson, type Page } from "@/lib/admin/api";
import {
  OFFICES,
  type FirmMessage,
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
async function officeIdByName(name: Office) {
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

// --- Sidebar badge -----------------------------------------------------------------------------------------

/** How many are new. The API counts them whatever page or filter is asked for. */
export async function liveInboxCounts() {
  const { meta } = await adminJson<{ meta: { newCount: number } }>(
    "/admin/messages",
    { query: { pageSize: 1 } },
  );
  return { messages: meta.newCount };
}
