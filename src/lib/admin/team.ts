// Users & roles: who can sign in, what each role can do, and what each person did lately.

import { adminJson, type Page, type Permission } from "@/lib/admin/api";
import { DEMO, daysAgo, demoDelay, demoId } from "@/lib/admin/demo";

const json = (body: unknown) => JSON.stringify(body);

export type Role = {
  key: string;
  name: string;
  builtIn: boolean;
  permissions: Permission[];
  users: number;
};

export type TeamUser = {
  id: string;
  name: string;
  /** Null for the first accounts, until they add one in My account. */
  email: string | null;
  username: string;
  /** The role's key. */
  role: string;
  /** What they can do: their role's permissions, or their own when the IT manager picked them. */
  permissions: Permission[];
  permissionsCustomised: boolean;
  /** The Our People profile they can edit. */
  person: string | null;
  lastActiveAt: string | null;
  status: "active" | "invited" | "deactivated";
  twoStep: boolean;
};

/** What each permission means, in the order of the design's grid. */
export const PERMISSIONS: { key: Permission; label: string; hint: string }[] = [
  {
    key: "edit_pages",
    label: "Edit pages and posts",
    hint: "Change website pages, shared blocks and Insights & News",
  },
  {
    key: "publish_pages",
    label: "Publish pages and posts",
    hint: "Put those changes on the site",
  },
  {
    key: "edit_own_profile",
    label: "Edit their own profile",
    hint: "Only their page on Our People",
  },
  {
    key: "edit_any_profile",
    label: "Edit every profile",
    hint: "Anyone on Our People",
  },
  {
    key: "bookings_messages",
    label: "Messages",
    hint: "Messages, AI chats and subscribers",
  },
  { key: "careers", label: "Careers", hint: "Roles on the Careers page" },
  { key: "media_library", label: "Media", hint: "Upload and change files" },
  {
    key: "users_roles_settings",
    label: "Users and settings",
    hint: "Users, roles, privacy and site settings",
  },
];

// --- Roles -----------------------------------------------------------------------------------------------
//
// Only a few people sign in: the IT manager (everything), Business development, the COO and HR. Those four are
// built into the server and can't be changed. For anyone else the IT manager adds a role and picks its pages.

/** The admin pages a role can open, as the IT manager picks them. Each is one or more server permissions. */
export const PAGE_ACCESS: {
  key: string;
  label: string;
  hint: string;
  permissions: Permission[];
}[] = [
  {
    key: "inbox",
    label: "Messages and Subscribers",
    hint: "Also AI chats: the server keeps these together",
    permissions: ["bookings_messages"],
  },
  {
    key: "media",
    label: "Media",
    hint: "Pictures and PDFs for posts",
    permissions: ["media_library"],
  },
  { key: "careers", label: "Careers", hint: "Open roles", permissions: ["careers"] },
  {
    key: "people",
    label: "Our People",
    hint: "Everyone's profile",
    permissions: ["edit_any_profile"],
  },
  {
    key: "website",
    label: "Website pages and Insights & News",
    hint: "Every page, Shared blocks and posts: the server keeps these together",
    permissions: ["edit_pages", "publish_pages"],
  },
];

/** What only the IT manager can open. */
export const IT_ONLY = "Users & roles and Site settings";

export const isItRole = (role: Pick<Role, "key">) => role.key === "super_admin";

/** What the screen calls a role. */
export const roleLabel = (role: Pick<Role, "key" | "name">) =>
  isItRole(role) ? "IT manager" : role.name;

/** The pages a role opens, from its permissions. */
export const pagesOf = (permissions: Permission[]) =>
  PAGE_ACCESS.filter((a) => a.permissions.some((p) => permissions.includes(p)));

/** Turns ticked pages back into server permissions. */
export const permissionsOf = (pageKeys: string[]) =>
  PAGE_ACCESS.filter((a) => pageKeys.includes(a.key)).flatMap((a) => a.permissions);

/**
 * What to save when someone's pages are picked for them alone. Editing their own profile isn't one of the pages,
 * so it stays as their role has it.
 */
export function personalPermissions(role: Role | undefined, pageKeys: string[]) {
  const permissions = permissionsOf(pageKeys);
  if (role?.permissions.includes("edit_own_profile")) {
    permissions.push("edit_own_profile");
  }
  return permissions;
}

// --- Sample data -------------------------------------------------------------------------------------------

const role = (key: string, name: string, permissions: Permission[], builtIn = true): Role => ({
  key,
  name,
  permissions,
  builtIn,
  users: 0,
});

const STAFF_PERMISSIONS: Permission[] = [
  "edit_pages",
  "publish_pages",
  "edit_own_profile",
  "edit_any_profile",
  "bookings_messages",
  "careers",
  "media_library",
];

let demoRoles: Role[] = [
  role(
    "super_admin",
    "IT manager",
    PERMISSIONS.map((p) => p.key),
  ),
  role("business_dev", "Business development", STAFF_PERMISSIONS),
  role("coo", "COO", STAFF_PERMISSIONS),
  role("hr", "HR", ["edit_own_profile", "careers"]),
];

const demoUser = (
  id: string,
  name: string,
  username: string,
  roleKey: string,
  daysSince: number,
  twoStep = false,
): TeamUser => ({
  id,
  name,
  username,
  email: `${username}@spaajibade.com`,
  role: roleKey,
  permissions: [],
  permissionsCustomised: false,
  person: null,
  lastActiveAt: daysAgo(daysSince),
  status: "active",
  twoStep,
});

let demoUsers: TeamUser[] = [
  demoUser("u1", "IT manager", "admin", "super_admin", 0, true),
  demoUser("u2", "Business development manager", "business_dev", "business_dev", 1, true),
  demoUser("u4", "Chief Operating Officer", "coo", "coo", 2, true),
  demoUser("u3", "HR manager", "hr", "hr", 4, true),
];

function changeDemoUser(id: string, patch: Partial<TeamUser>) {
  demoUsers = demoUsers.map((u) => (u.id === id ? { ...u, ...patch } : u));
  return withDemoPermissions(demoUsers.find((u) => u.id === id)!);
}

/** Someone without their own picks has whatever their role has now. */
function withDemoPermissions(user: TeamUser): TeamUser {
  if (user.permissionsCustomised) return user;
  const own = demoRoles.find((r) => r.key === user.role);
  return { ...user, permissions: own?.permissions ?? [] };
}

// --- Users -------------------------------------------------------------------------------------------------

type ApiUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: string;
  permissions: Permission[];
  permissionsCustomised: boolean;
  person: string | null;
  status: TeamUser["status"];
  twoFactorEnabled: boolean;
  lastLoginAt: string | null;
};

const toUser = (u: ApiUser): TeamUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  username: u.username,
  role: u.role,
  permissions: u.permissions,
  permissionsCustomised: u.permissionsCustomised,
  person: u.person,
  lastActiveAt: u.lastLoginAt,
  status: u.status,
  twoStep: u.twoFactorEnabled,
});

async function sendUser(path: string, method: string, body?: unknown) {
  const { data } = await adminJson<{ data: ApiUser }>(`/admin/users${path}`, {
    method,
    body: body === undefined ? undefined : json(body),
  });
  return toUser(data);
}

export async function listUsers(): Promise<TeamUser[]> {
  if (DEMO) return demoDelay().then(() => demoUsers.map(withDemoPermissions));
  const all: ApiUser[] = [];
  for (let page = 1; ; page++) {
    const { data, meta } = await adminJson<Page<ApiUser>>("/admin/users", {
      query: { page, pageSize: 50 },
      fresh: true,
    });
    all.push(...data);
    if (page >= meta.totalPages) return all.map(toUser);
  }
}

/**
 * The username a new person gets for their role: the one the sign-in screen's role card sends, so they can just
 * pick their role. Other roles get the role's name.
 */
export function suggestedUsername(role: Role | undefined) {
  if (!role) return "";
  if (isItRole(role)) return "admin";
  if (role.builtIn) return role.key;
  // A username starts with a letter.
  return role.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+|_$/g, "");
}

/**
 * Creates the account with a one-time password the IT manager hands over. Signing in with it asks them to choose
 * their own straight away. Email is optional: it's only used for reset links.
 */
export async function addUser(input: {
  name: string;
  username: string;
  email: string | null;
  role: string;
  temporaryPassword: string;
  /** Only when their pages differ from their role's. */
  permissions?: Permission[];
}): Promise<TeamUser> {
  if (!DEMO) return sendUser("", "POST", { ...input, person: null });
  if (demoUsers.some((u) => u.username.toLowerCase() === input.username.toLowerCase())) {
    throw new Error(`Someone already signs in as “${input.username}”. Pick another username.`);
  }
  if (input.email && demoUsers.some((u) => u.email?.toLowerCase() === input.email!.toLowerCase())) {
    throw new Error("Someone with that email is already a user.");
  }
  const added: TeamUser = {
    id: demoId(),
    name: input.name,
    username: input.username,
    email: input.email,
    role: input.role,
    permissions: input.permissions ?? [],
    permissionsCustomised: !!input.permissions,
    person: null,
    lastActiveAt: null,
    status: "invited",
    twoStep: false,
  };
  demoUsers = [...demoUsers, added];
  return withDemoPermissions(added);
}

/** Replaces their password with a new one-time password; their next sign-in asks them to choose their own. */
export async function setTemporaryPassword(id: string, temporaryPassword: string) {
  if (!DEMO)
    await adminJson(`/admin/users/${id}/temporary-password`, {
      method: "POST",
      body: json({ temporaryPassword }),
    });
}

/** Changes their name, or what they alone can open. `permissions: null` goes back to their role's pages. */
export async function saveUserDetails(
  id: string,
  patch: { name?: string; permissions?: Permission[] | null },
) {
  if (!DEMO) return sendUser(`/${id}`, "PATCH", patch);
  const { permissions, ...rest } = patch;
  if (permissions === undefined) return changeDemoUser(id, rest);
  return changeDemoUser(id, {
    ...rest,
    permissions: permissions ?? [],
    permissionsCustomised: permissions !== null,
  });
}

export async function changeUserRole(
  id: string,
  roleKey: string,
  note: string,
) {
  if (DEMO) return changeDemoUser(id, { role: roleKey });
  return sendUser(`/${id}/role`, "POST", {
    role: roleKey,
    note: note.trim() || null,
  });
}

/** Emails them the same 30-minute link as "Forgot password?". */
export async function sendPasswordReset(id: string) {
  if (!DEMO)
    await adminJson(`/admin/users/${id}/password-reset`, { method: "POST" });
}

/** Signs them out on every device, without changing their password. */
export async function signOutEverywhere(id: string) {
  if (!DEMO)
    await adminJson(`/admin/users/${id}/revoke-sessions`, { method: "POST" });
}

/** How many of their drafts aren't on the site yet, to hand over when they leave. */
export async function countUnpublished(id: string) {
  if (DEMO) return 2;
  const { data } = await adminJson<{ data: { unpublishedItems: number } }>(
    `/admin/users/${id}`,
    { fresh: true },
  );
  return data.unpublishedItems;
}

/** Stops them signing in. Their unpublished work can go to someone else; published work stays credited to them. */
export async function deactivateUser(id: string, reassignTo: string | null) {
  if (DEMO)
    return {
      user: changeDemoUser(id, { status: "deactivated" }),
      reassigned: reassignTo ? 2 : 0,
    };
  const { data } = await adminJson<{
    data: { user: ApiUser; reassigned: number };
  }>(`/admin/users/${id}/deactivate`, {
    method: "POST",
    body: json({ reassignTo }),
  });
  return { user: toUser(data.user), reassigned: data.reassigned };
}

export async function reactivateUser(id: string) {
  return DEMO
    ? changeDemoUser(id, { status: "active" })
    : sendUser(`/${id}/reactivate`, "POST");
}

// --- Roles -------------------------------------------------------------------------------------------------

type ApiRole = Omit<Role, "users"> & { userCount: number };
const toRole = ({ userCount, ...r }: ApiRole): Role => ({
  ...r,
  users: userCount,
});

export async function listRoles(): Promise<Role[]> {
  if (DEMO) {
    return demoRoles.map((r) => ({
      ...r,
      users: demoUsers.filter((u) => u.role === r.key).length,
    }));
  }
  const { data } = await adminJson<{ data: ApiRole[] }>("/admin/roles", {
    fresh: true,
  });
  return data.map(toRole);
}

/** Adds a custom role, or changes one. The server's built-in roles can't be changed. */
export async function saveRole(
  key: string | null,
  input: { name: string; permissions: Permission[] },
) {
  if (DEMO) {
    if (key)
      demoRoles = demoRoles.map((r) =>
        r.key === key ? { ...r, ...input } : r,
      );
    else
      demoRoles = [
        ...demoRoles,
        { ...input, key: demoId(), builtIn: false, users: 0 },
      ];
    return;
  }
  await adminJson(key ? `/admin/roles/${key}` : "/admin/roles", {
    method: key ? "PATCH" : "POST",
    body: json(input),
  });
}

export async function deleteRole(key: string) {
  if (DEMO) {
    demoRoles = demoRoles.filter((r) => r.key !== key);
    return;
  }
  await adminJson(`/admin/roles/${key}`, { method: "DELETE" });
}

// --- Activity log ------------------------------------------------------------------------------------------

export type ActivityChange = { field: string; before: unknown; after: unknown };

/** One thing someone did. The server writes it, and nothing can change or delete it. */
export type Activity = {
  id: string;
  at: string;
  /** Null when the site did it by itself, such as a scheduled publish, or the account is gone. */
  actor: { id: string; username: string; name: string } | null;
  action: string;
  /** The kind of record, such as "Page", "Insight" or "User". */
  entity: string;
  entityId: string | null;
  key: string | null;
  summary: string;
  /** For settings, users and roles: what each field was and is now. */
  changes: ActivityChange[] | null;
  /** For pages and content: which parts changed. */
  changedFields: string[] | null;
  /** The version a publish made. */
  version: number | null;
};

export type ActivityQuery = {
  actor?: string;
  entity?: string;
  /** Lagos days, such as "2026-12-01". Both ends are included. */
  from?: string;
  to?: string;
  page: number;
};
export type ActivityPage = { entries: Activity[]; total: number; pages: number };

const LOG_PAGE_SIZE = 50;
const lagosTime = (day: string, time: string) =>
  new Date(`${day}T${time}+01:00`).toISOString();

/** What people did in the admin, newest first, a page at a time. */
export async function listActivity(query: ActivityQuery): Promise<ActivityPage> {
  const from = query.from ? lagosTime(query.from, "00:00:00.000") : undefined;
  const to = query.to ? lagosTime(query.to, "23:59:59.999") : undefined;
  if (DEMO) return demoActivity(query, from, to);
  const { data, meta } = await adminJson<Page<Activity>>("/admin/activity", {
    query: {
      actor: query.actor || undefined,
      entity: query.entity || undefined,
      from,
      to,
      page: query.page,
      pageSize: LOG_PAGE_SIZE,
    },
    fresh: true,
  });
  return { entries: data, total: meta.total, pages: meta.totalPages };
}

/** Every entry the filters match, for the download. Read one page after another to go easy on the server. */
export async function listWholeActivity(query: Omit<ActivityQuery, "page">) {
  const entries: Activity[] = [];
  for (let page = 1; ; page++) {
    const next = await listActivity({ ...query, page });
    entries.push(...next.entries);
    if (page >= next.pages) return entries;
  }
}

const demoEntry = (
  userId: string,
  at: string,
  entity: string,
  action: string,
  summary: string,
  details: Partial<Activity> = {},
): Activity => {
  const user = demoUsers.find((u) => u.id === userId);
  return {
    id: `${userId}-${at}`,
    at,
    actor: user ? { id: user.id, username: user.username, name: user.name } : null,
    action,
    entity,
    entityId: null,
    key: null,
    summary,
    changes: null,
    changedFields: null,
    version: null,
    ...details,
  };
};

const DEMO_LOG: Activity[] = [
  demoEntry("u2", daysAgo(0, 10, 12), "Page", "page.publish", "Published the Home page", {
    key: "home",
    changedFields: ["heroSlides", "practiceAreasSection"],
    version: 7,
  }),
  demoEntry("u2", daysAgo(0, 10, 4), "Media", "media.upload", "Uploaded GAID-Framework-Exemption.pdf"),
  demoEntry("u1", daysAgo(0, 9, 15), "User", "user.role.change", "Changed HR manager's role", {
    changes: [{ field: "role", before: "coo", after: "hr" }],
  }),
  demoEntry("", daysAgo(0, 9, 0), "Insight", "insights.publish", "Published a scheduled post", {
    changedFields: ["title", "body"],
    version: 1,
  }),
  demoEntry("u3", daysAgo(1, 16, 30), "Job", "jobs.publish", "Published the role Trainee Associate"),
  demoEntry("u4", daysAgo(1, 14, 5), "Subscriber", "newsletter.export", "Exported the subscribers"),
  demoEntry("u1", daysAgo(2, 15, 20), "Settings", "settings.update", "Changed the site settings", {
    changes: [
      { field: "firmName", before: "SPA Ajibade & Co.", after: "S.P.A. Ajibade & Co." },
      { field: "shareImage", before: null, after: "share-2026.jpg" },
    ],
  }),
  demoEntry("u1", daysAgo(4, 10, 30), "User", "user.password.set", "Set a one-time password for Chief Operating Officer", {
    changes: [{ field: "password", before: null, after: null }],
  }),
];

async function demoActivity(
  query: ActivityQuery,
  from?: string,
  to?: string,
): Promise<ActivityPage> {
  await demoDelay();
  const entries = DEMO_LOG.filter(
    (entry) =>
      (!query.actor || entry.actor?.id === query.actor) &&
      (!query.entity || entry.entity === query.entity) &&
      (!from || entry.at >= from) &&
      (!to || entry.at <= to),
  );
  return { entries, total: entries.length, pages: 1 };
}
