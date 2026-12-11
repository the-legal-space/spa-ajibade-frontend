// Users & roles, Site settings (general, notification emails, redirects, trash) and the top-bar search against
// the real API. The screens keep the shapes they use in demo mode.

import {
  adminJson,
  publishDoc,
  saveDoc,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import type {
  General,
  Notify,
  Redirect,
  SearchHit,
  TrashItem,
} from "@/lib/admin/content";
import {
  OFFICES,
  type Office,
  type Role,
  type TeamUser,
} from "@/lib/admin/data";
import { PAGE_KEYS } from "@/lib/admin/pages-live";

const json = (body: unknown) => JSON.stringify(body);

// --- Users -------------------------------------------------------------------------------------------------

const ROLE_KEYS: Record<Role, string> = {
  "Super admin": "super_admin",
  "Communications editor": "comms_editor",
  Reviewer: "reviewer",
  Author: "author",
  Intake: "intake",
  HR: "hr",
};

function roleLabel(key: string | undefined): Role {
  const found = Object.entries(ROLE_KEYS).find(([, k]) => k === key);
  return (found?.[0] as Role | undefined) ?? "Author";
}

type ApiUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  roles: string[];
  status: TeamUser["status"];
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
};

function toUser(u: ApiUser): TeamUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email ?? u.username,
    role: roleLabel(u.roles[0]),
    lastActiveAt: u.lastLoginAt,
    status: u.status,
    twoStep: u.twoFactorEnabled,
  };
}

export async function listLiveUsers() {
  const { data } = await adminJson<Page<ApiUser>>("/admin/users", {
    query: { pageSize: 50 },
    fresh: true,
  });
  return data.map(toUser);
}

/** Invites someone; the API emails them a link to set their password. Their username comes from their email. */
export async function inviteLiveUser(input: {
  name: string;
  email: string;
  role: Role;
}) {
  const local = input.email.split("@")[0]!.toLowerCase();
  const username = /^[a-z]/.test(local)
    ? local.replace(/[^a-z0-9._-]/g, "")
    : `u${local.replace(/[^a-z0-9._-]/g, "")}`;
  const { data } = await adminJson<{ data: ApiUser }>("/admin/users", {
    method: "POST",
    body: json({
      email: input.email,
      name: input.name,
      username,
      roles: [ROLE_KEYS[input.role]],
      person: null,
    }),
  });
  return toUser(data);
}

/** A role change or deactivate / reactivate, each through its own endpoint. */
export async function updateLiveUser(
  id: string,
  patch: Partial<Pick<TeamUser, "role" | "status">>,
) {
  if (patch.role) {
    await adminJson(`/admin/users/${id}/role`, {
      method: "POST",
      body: json({ role: ROLE_KEYS[patch.role], note: null }),
    });
  }
  if (patch.status === "deactivated") {
    await adminJson(`/admin/users/${id}/deactivate`, {
      method: "POST",
      body: json({ reassignTo: null }),
    });
  } else if (patch.status === "active") {
    await adminJson(`/admin/users/${id}/reactivate`, { method: "POST" });
  }
  const { data } = await adminJson<{ data: ApiUser }>(`/admin/users/${id}`, {
    fresh: true,
  });
  return toUser(data);
}

// --- Site settings -----------------------------------------------------------------------------------------

type Settings = Editable & Record<string, unknown>;
const SETTINGS = "/admin/settings";

async function getSettings() {
  const { data } = await adminJson<{ data: Settings }>(SETTINGS, {
    fresh: true,
  });
  return data;
}

async function changeSettings(change: (doc: Settings) => void, note: string) {
  const doc = await getSettings();
  change(doc);
  await saveDoc<Settings>(SETTINGS, doc);
  await publishDoc(SETTINGS, { note });
}

/**
 * The site name and tagline are in the settings. The default page title and description aren't in the API
 * yet: they're shown from `defaults` and not saved.
 */
export async function getLiveGeneral(defaults: General): Promise<General> {
  const doc = await getSettings();
  return {
    ...defaults,
    siteName: String(doc.firmName ?? ""),
    tagline: String(doc.tagline ?? ""),
  };
}

export async function saveLiveGeneral(g: General) {
  await changeSettings((doc) => {
    doc.firmName = g.siteName;
    doc.tagline = g.tagline;
  }, "General settings");
  return g;
}

// Notification emails per office. The settings keep office ids; names come from the offices list.

type Recipients = {
  users: string[];
  emails: string[];
  channels: Record<string, boolean>;
};
type NotifySettings = {
  bookingsByOffice: (Recipients & { office: string })[];
  messages: Recipients;
};

async function officeIds() {
  const { data } = await adminJson<Page<{ id: string; name: string }>>(
    "/admin/content/offices",
    { query: { pageSize: 50 } },
  );
  return data;
}

const emptyRecipients = (): Recipients => ({
  users: [],
  emails: [],
  channels: { email: true, bell: true, sms: false },
});

export async function getLiveNotifications(): Promise<Notify[]> {
  const [doc, offices] = await Promise.all([getSettings(), officeIds()]);
  const notify = doc.notifications as NotifySettings;
  return OFFICES.map((office) => {
    const id = offices.find((o) => o.name === office)?.id;
    const bookings =
      notify.bookingsByOffice.find((b) => b.office === id)?.emails ?? [];
    // Messages aren't split by office in the API: the one list shows under Lagos.
    const messages = office === "Lagos" ? notify.messages.emails : [];
    return { office, bookings, messages };
  });
}

export async function saveLiveNotifications(list: Notify[]) {
  const offices = await officeIds();
  await changeSettings((doc) => {
    const notify = doc.notifications as NotifySettings;
    for (const entry of list) {
      const id = offices.find((o) => o.name === entry.office)?.id;
      if (!id) continue;
      let row = notify.bookingsByOffice.find((b) => b.office === id);
      if (!row) {
        row = { office: id, ...emptyRecipients() };
        notify.bookingsByOffice.push(row);
      }
      row.emails = entry.bookings;
    }
    const lagos = list.find((entry) => entry.office === ("Lagos" as Office));
    if (lagos) notify.messages.emails = lagos.messages;
  }, "Notification emails");
  return list;
}

// --- Redirects ---------------------------------------------------------------------------------------------

type ApiRedirect = {
  id: string;
  from: string;
  to: string;
  hitsLast30Days: number;
  createdAt: string;
};

const toRedirect = (r: ApiRedirect): Redirect => ({
  id: r.id,
  from: r.from,
  to: r.to,
  hits: r.hitsLast30Days,
  addedAt: r.createdAt,
});

export async function listLiveRedirects() {
  const { data } = await adminJson<Page<ApiRedirect>>("/admin/redirects", {
    query: { pageSize: 50 },
    fresh: true,
  });
  return data.map(toRedirect);
}

export async function addLiveRedirect(from: string, to: string) {
  const { data } = await adminJson<{ data: ApiRedirect }>("/admin/redirects", {
    method: "POST",
    body: json({ from, to }),
  });
  return toRedirect(data);
}

export async function deleteLiveRedirect(id: string) {
  await adminJson(`/admin/redirects/${id}`, { method: "DELETE" });
}

// --- Trash -------------------------------------------------------------------------------------------------

type ApiTrash = {
  id: string;
  entity: string;
  label: string;
  deletedBy: { name: string } | null;
  deletedAt: string;
  daysLeft: number;
};

const ENTITY_NAMES: Record<string, string> = {
  "practice-areas": "Practice area",
  people: "Person",
  insights: "Post",
  jobs: "Job",
  faqs: "FAQ",
  offices: "Office",
  media: "Media",
  "custom-pages": "Page",
};

export async function listLiveTrash(): Promise<TrashItem[]> {
  const { data } = await adminJson<{ data: ApiTrash[] }>("/admin/trash", {
    fresh: true,
  });
  return data.map((t) => ({
    id: t.id,
    label: `${ENTITY_NAMES[t.entity] ?? t.entity}: ${t.label}`,
    deletedBy: t.deletedBy?.name ?? "—",
    deletedAt: t.deletedAt,
    daysLeft: t.daysLeft,
  }));
}

/** Restores as a draft, so it can be checked before it goes back on the site. */
export async function restoreLiveTrash(id: string) {
  await adminJson(`/admin/trash/${id}/restore`, {
    method: "POST",
    body: json({ as: "draft" }),
  });
}

export async function purgeLiveTrash(id: string) {
  await adminJson(`/admin/trash/${id}`, { method: "DELETE" });
}

// --- Search ------------------------------------------------------------------------------------------------

type ApiHit = {
  id?: string;
  title: string;
  subtitle?: string | null;
  pageKey?: string;
  section?: string;
};
type ApiSearch = {
  people: ApiHit[];
  practiceAreas: ApiHit[];
  insights: ApiHit[];
  jobs: ApiHit[];
  faqs: ApiHit[];
  pageSections: ApiHit[];
};

const pageIdForKey = (key: string) =>
  Object.entries(PAGE_KEYS).find(([, k]) => k === key)?.[0] ?? key;

/** What the dashboard edits that matches: people, practice areas, posts, jobs, FAQs and page sections. */
export async function searchLive(q: string): Promise<SearchHit[]> {
  const { data } = await adminJson<{ data: ApiSearch }>("/admin/search", {
    query: { q },
  });
  const hit = (
    group: SearchHit["group"],
    h: ApiHit,
    href: string,
  ): SearchHit => ({ group, label: h.title, detail: h.subtitle ?? "", href });
  return [
    ...data.people.map((h) =>
      hit("People", h, `/admin/people/edit/?id=person-${h.id}`),
    ),
    ...data.practiceAreas.map((h) =>
      hit(
        "Practice areas",
        h,
        `/admin/practice-areas/edit/?id=practice-area-${h.id}`,
      ),
    ),
    ...data.insights.map((h) =>
      hit("Insights", h, `/admin/insights/post/?id=${h.id}`),
    ),
    ...data.jobs.map((h) => hit("Careers", h, "/admin/careers/")),
    ...data.faqs.map((h) => hit("Shared blocks", h, "/admin/blocks/faqs/")),
    ...data.pageSections.map((h) =>
      hit("Pages", h, `/admin/pages/edit/?id=${pageIdForKey(h.pageKey ?? "")}`),
    ),
  ].slice(0, 20);
}
