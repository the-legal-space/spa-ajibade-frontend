// Users & roles, Site settings (general, notification emails, redirects, trash) and the top-bar search against
// the real API. The screens keep the shapes they use in demo mode.

import {
  adminFetch,
  adminJson,
  clearAdminCache,
  publishDoc,
  saveDoc,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import type {
  General,
  Integration,
  Notify,
  NotifyRoute,
  PersonData,
  PrivacyOverview,
  PrivacyRequest,
  Redirect,
  SearchHit,
  TrashItem,
} from "@/lib/admin/content";
import { dashboardHref } from "@/lib/admin/links";
import { type Role, type TeamUser } from "@/lib/admin/data";

const json = (body: unknown) => JSON.stringify(body);

/** Every page of a list, always from the API. */
async function listAll<T>(path: string) {
  const all: T[] = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await adminJson<Page<T>>(path, {
      query: { page, pageSize: 50 },
      fresh: true,
    });
    all.push(...data);
    if (page >= meta.totalPages) return all;
  }
}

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

type Expanded = Record<string, { kind: string; url: string; alt: string }>;

/** A picture the settings hold by id, with what's needed to show it. */
function pictureOf(doc: Settings, key: string): General["logo"] {
  const id = doc[key] as string | null;
  if (!id) return null;
  const found = (doc._expanded as Expanded | undefined)?.[id];
  return { id, name: found?.alt || "Chosen", url: found?.url ?? null };
}

function toGeneral(doc: Settings): General {
  const seo = doc.seoDefaults as { title: string; description: string } | null;
  return {
    siteName: String(doc.firmName ?? ""),
    tagline: String(doc.tagline ?? ""),
    title: seo?.title ?? "",
    description: seo?.description ?? "",
    logo: pictureOf(doc, "logo"),
    favicon: pictureOf(doc, "favicon"),
    shareImage: pictureOf(doc, "shareImage"),
  };
}

export const getLiveGeneral = async () => toGeneral(await getSettings());

export async function saveLiveGeneral(g: General) {
  await changeSettings((doc) => {
    const title = g.title.trim();
    const description = g.description.trim();
    doc.firmName = g.siteName.trim();
    doc.tagline = g.tagline.trim();
    doc.seoDefaults = title && description ? { title, description } : null;
    doc.logo = g.logo?.id ?? null;
    doc.favicon = g.favicon?.id ?? null;
    doc.shareImage = g.shareImage?.id ?? null;
  }, "General settings");
  return g;
}

// --- Notifications: who hears about what. Saved at once, with no draft ----------------------------------------

type Route = {
  users: string[];
  emails: string[];
  channels: { email: boolean; bell: boolean; sms: boolean };
};
type Routing = {
  bookingsByOffice: (Route & { office: string })[];
  messages: Route;
  reviews: Route;
  unansweredAi: Route;
};

const NOTIFICATIONS = "/admin/settings/notifications";

async function getRouting() {
  const { data } = await adminJson<{ data: Routing }>(NOTIFICATIONS, {
    fresh: true,
  });
  return data;
}

const noRoute = (): Route => ({
  users: [],
  emails: [],
  channels: { email: true, bell: true, sms: false },
});

const fromRoute = (route: Route): NotifyRoute => ({
  users: route.users,
  emails: route.emails,
  email: route.channels.email,
  bell: route.channels.bell,
});

const toRoute = (route: NotifyRoute): Route => ({
  users: route.users,
  emails: route.emails,
  channels: { email: route.email, bell: route.bell, sms: false },
});

export async function getLiveNotifications(): Promise<Notify[]> {
  const [routing, offices] = await Promise.all([
    getRouting(),
    adminJson<Page<{ id: string; name: string }>>("/admin/content/offices", {
      query: { pageSize: 50 },
    }),
  ]);
  return [
    ...offices.data.map((office) => ({
      id: office.id,
      title: `New bookings, ${office.name}`,
      route: fromRoute(
        routing.bookingsByOffice.find((b) => b.office === office.id) ??
          noRoute(),
      ),
    })),
    {
      id: "messages",
      title: "New messages",
      route: fromRoute(routing.messages),
    },
    {
      id: "reviews",
      title: "Posts sent for review",
      route: fromRoute(routing.reviews),
    },
  ];
}

export async function saveLiveNotifications(list: Notify[]) {
  const routing = await getRouting();
  const routeOf = (id: string) => list.find((n) => n.id === id)?.route;
  const messages = routeOf("messages");
  const reviews = routeOf("reviews");
  const body: Routing = {
    bookingsByOffice: list
      .filter((n) => n.id !== "messages" && n.id !== "reviews")
      .map((n) => ({ office: n.id, ...toRoute(n.route) })),
    messages: messages ? toRoute(messages) : routing.messages,
    reviews: reviews ? toRoute(reviews) : routing.reviews,
    unansweredAi: routing.unansweredAi,
  };
  await adminJson(NOTIFICATIONS, { method: "PUT", body: json(body) });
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
  return (await listAll<ApiRedirect>("/admin/redirects")).map(toRedirect);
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
  media: "File",
  "custom-pages": "Page",
  "recognition-directories": "Directory",
  awards: "Award",
  industries: "Industry",
  pageSection: "Section",
};

export async function listLiveTrash(): Promise<TrashItem[]> {
  const items = await listAll<ApiTrash>("/admin/trash");
  return items.map((t) => ({
    id: t.id,
    label: `${ENTITY_NAMES[t.entity] ?? "Item"}: ${t.label}`,
    // A file comes back as it was; everything else can come back as a draft or live.
    canBeLive: t.entity !== "media",
    deletedBy: t.deletedBy?.name ?? "someone",
    deletedAt: t.deletedAt,
    daysLeft: t.daysLeft,
  }));
}

/** What comes back with it: a practice area's sections, contacts and posts. Other items list nothing. */
export async function previewLiveRestore(id: string) {
  const { data } = await adminJson<{
    data: { comesBackWith: { label: string; value: string }[] };
  }>(`/admin/trash/${id}/restore-preview`, { fresh: true });
  return data.comesBackWith;
}

export async function restoreLiveTrash(id: string, as: "draft" | "live") {
  await adminJson(`/admin/trash/${id}/restore`, {
    method: "POST",
    body: json({ as }),
  });
  clearAdminCache(); // it's back on its own screen too
}

// --- Search ------------------------------------------------------------------------------------------------

type ApiHit = {
  id?: string;
  title: string;
  subtitle?: string | null;
  path: string;
};
type ApiSearch = {
  people: ApiHit[];
  practiceAreas: ApiHit[];
  insights: ApiHit[];
  jobs: ApiHit[];
  faqs: ApiHit[];
  pageSections: ApiHit[];
  placements: ApiHit[];
};

/** What the dashboard edits that matches, and where the people and practice areas found show on the site. */
export async function searchLive(q: string): Promise<SearchHit[]> {
  const { data } = await adminJson<{ data: ApiSearch }>("/admin/search", {
    query: { q },
  });
  const hits = (group: SearchHit["group"], list: ApiHit[]): SearchHit[] =>
    list.map((h) => ({
      group,
      label: h.title,
      detail: h.subtitle ?? "",
      href: dashboardHref(h.path),
    }));
  return [
    ...hits("People", data.people),
    ...hits("Practice areas", data.practiceAreas),
    ...hits("Insights", data.insights),
    ...hits("Careers", data.jobs),
    ...hits("Shared blocks", data.faqs),
    ...hits("Pages", data.pageSections),
    ...hits("Shows on", data.placements),
  ];
}

// --- Privacy and data --------------------------------------------------------------------------------------

type ApiPrivacy = {
  retention: PrivacyOverview["retention"];
  consentLog: PrivacyOverview["consents"];
};
const toPrivacy = (p: ApiPrivacy) => ({
  retention: p.retention,
  consents: p.consentLog,
});

const REQUEST_KINDS: Record<string, string> = {
  subscriber_removal: "Subscriber removed",
  export: "Copy exported",
  erasure: "Erased",
};

export async function getLivePrivacy(): Promise<PrivacyOverview> {
  const { data } = await adminJson<{ data: ApiPrivacy }>("/admin/privacy", {
    fresh: true,
  });
  return toPrivacy(data);
}

export async function saveLiveRetention(
  retention: PrivacyOverview["retention"],
): Promise<PrivacyOverview> {
  const { data } = await adminJson<{ data: ApiPrivacy }>(
    "/admin/privacy/retention",
    { method: "PUT", body: json(retention) },
  );
  return toPrivacy(data);
}

type Counts = {
  bookings: number;
  messages: number;
  enquiries: number;
  subscribers: number;
};

export async function listLivePrivacyRequests(): Promise<PrivacyRequest[]> {
  const requests = await listAll<{
    id: string;
    kind: string;
    note: string | null;
    records: Counts;
    byName: string | null;
    createdAt: string;
  }>("/admin/privacy/requests");
  return requests.map((r) => ({
    id: r.id,
    kind: REQUEST_KINDS[r.kind] ?? "Request",
    note: r.note ?? "",
    records: Object.values(r.records).reduce((sum, n) => sum + n, 0),
    by: r.byName ?? "someone",
    at: r.createdAt,
  }));
}

type Found = {
  bookings: { reference: string }[];
  messages: { reference: string; subject: string | null }[];
  enquiries: { reference: string }[];
  subscribers: { status: string }[];
  consentLog: unknown[];
  total: number;
};

/** Every record holding this email or phone number. A POST, so it never ends up in an address or a log. */
export async function findLivePersonData(query: string): Promise<PersonData> {
  const { data } = await adminJson<{ data: Found }>("/admin/privacy/search", {
    method: "POST",
    body: json({ query }),
  });
  const places = [
    {
      where: "Bookings",
      detail: data.bookings.map((b) => b.reference).join(", "),
      count: data.bookings.length,
    },
    {
      where: "Messages",
      detail: data.messages.map((m) => m.subject ?? m.reference).join(", "),
      count: data.messages.length,
    },
    {
      where: "Enquiries",
      detail: data.enquiries.map((e) => e.reference).join(", "),
      count: data.enquiries.length,
    },
    {
      where: "Subscribers",
      detail: data.subscribers.map((s) => s.status).join(", "),
      count: data.subscribers.length,
    },
  ];
  return { query, places: places.filter((p) => p.count > 0) };
}

export async function exportLivePersonData(query: string) {
  const res = await adminFetch("/admin/privacy/export", {
    method: "POST",
    body: json({ query }),
  });
  return res.blob();
}

export async function eraseLivePersonData(query: string) {
  await adminJson("/admin/privacy/erase", {
    method: "POST",
    body: json({ query }),
  });
  clearAdminCache(); // the inbox and subscribers changed too
}

// --- Integrations and export -------------------------------------------------------------------------------

const INTEGRATION_TEXT: Record<string, string> = {
  cloudinary: "Stores and resizes pictures",
  email_platform: "Sends newsletters to subscribers",
  microsoft_365: "Puts bookings in lawyers' calendars and adds Teams links",
  analytics: "Counts visits and popular pages",
};

export async function listLiveIntegrations(): Promise<Integration[]> {
  const { data } = await adminJson<{
    data: {
      key: string;
      name: string;
      connected: boolean;
      files: number | null;
    }[];
  }>("/admin/integrations");
  return data.map((i) => ({
    id: i.key,
    name: i.name,
    text: INTEGRATION_TEXT[i.key] ?? "",
    connected: i.connected,
    detail: i.files === null ? undefined : `${i.files} files`,
  }));
}

/** Every page, setting and collection as one file. No client or subscriber data is in it. */
export async function exportLiveContent() {
  const res = await adminFetch("/admin/export");
  return res.blob();
}
