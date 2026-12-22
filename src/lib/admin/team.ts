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
  /** The Our People profile they can edit. */
  person: string | null;
  lastActiveAt: string | null;
  status: "active" | "invited" | "deactivated";
  twoStep: boolean;
};

export type Activity = { id: string; text: string; at: string };

/** What each permission means, in the order of the design's grid. */
export const PERMISSIONS: { key: Permission; label: string; hint: string }[] = [
  {
    key: "edit_pages",
    label: "Edit pages",
    hint: "Change website pages and shared blocks",
  },
  {
    key: "publish_pages",
    label: "Publish pages",
    hint: "Put page changes on the site",
  },
  {
    key: "write_insights",
    label: "Write posts",
    hint: "Write their own Insights & News",
  },
  {
    key: "approve_insights",
    label: "Approve posts",
    hint: "Edit, approve and publish anyone's posts",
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
    label: "Bookings and messages",
    hint: "Clients, messages and subscribers",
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
// Only a few people sign in: the IT manager (everything), the BDM (insights and the inbox), the COO (careers,
// messages and bookings) and HR (careers). The IT manager can change what any of them opens, and add a role for
// anyone else. On the server the IT manager is the built-in "super_admin" role and HR starts as the built-in
// "hr" role; every other role is a custom one, which the IT manager names and picks pages for.

/** The admin pages a role can open, as the IT manager picks them. Each is one or more server permissions. */
export const PAGE_ACCESS: {
  key: string;
  label: string;
  hint: string;
  permissions: Permission[];
}[] = [
  {
    key: "insights",
    label: "Insights & News",
    hint: "Write, edit and publish posts",
    permissions: ["write_insights", "approve_insights"],
  },
  {
    key: "inbox",
    label: "Messages, Subscribers and bookings",
    hint: "Also AI chats and Discuss a Mandate: the server keeps these together",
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
    label: "Website pages",
    hint: "Home, About Us, Practice Areas, Shared blocks and the rest",
    permissions: ["edit_pages", "publish_pages"],
  },
];

/** What only the IT manager can open. */
export const IT_ONLY = "Users & roles and Site settings";

/** The server's other built-in roles, from the first design. Nobody needs them, so they're hidden. */
const OLD_ROLES = ["comms_editor", "reviewer", "author", "intake"];

export const isItRole = (role: Pick<Role, "key">) => role.key === "super_admin";
export const isOldRole = (role: Pick<Role, "key">) => OLD_ROLES.includes(role.key);

/** What the screen calls a role: the server's "Super admin" is the IT manager. */
export const roleLabel = (role: Pick<Role, "key" | "name">) =>
  isItRole(role) ? "IT manager" : role.name;

/** The roles the firm starts with, offered to set up until they exist on the server. */
export const SUGGESTED_ROLES: { name: string; pages: string[] }[] = [
  { name: "BDM", pages: ["insights", "inbox", "media"] },
  { name: "COO", pages: ["careers", "inbox"] },
  { name: "HR", pages: ["careers"] },
];

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The pages a role opens, from its permissions. */
export const pagesOf = (permissions: Permission[]) =>
  PAGE_ACCESS.filter((a) => a.permissions.some((p) => permissions.includes(p)));

/** Turns ticked pages back into server permissions. */
export const permissionsOf = (pageKeys: string[]) =>
  PAGE_ACCESS.filter((a) => pageKeys.includes(a.key)).flatMap((a) => a.permissions);

// --- Sample data -------------------------------------------------------------------------------------------

const role = (key: string, name: string, permissions: Permission[], builtIn = true): Role => ({
  key,
  name,
  permissions,
  builtIn,
  users: 0,
});

let demoRoles: Role[] = [
  role(
    "super_admin",
    "Super admin",
    PERMISSIONS.map((p) => p.key),
  ),
  role("bdm", "BDM", permissionsOf(["insights", "inbox", "media"]), false),
  role("coo", "COO", permissionsOf(["careers", "inbox"]), false),
  role("hr", "HR", ["careers"]),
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
  person: null,
  lastActiveAt: daysAgo(daysSince),
  status: "active",
  twoStep,
});

let demoUsers: TeamUser[] = [
  demoUser("u1", "IT manager", "admin", "super_admin", 0, true),
  demoUser("u2", "Business development manager", "business_dev", "bdm", 1, true),
  demoUser("u4", "Chief Operating Officer", "coo", "coo", 2, true),
  demoUser("u3", "HR manager", "hr", "hr", 4, true),
];

function changeDemoUser(id: string, patch: Partial<TeamUser>) {
  demoUsers = demoUsers.map((u) => (u.id === id ? { ...u, ...patch } : u));
  return demoUsers.find((u) => u.id === id)!;
}

// --- Users -------------------------------------------------------------------------------------------------

type ApiUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: string;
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
  if (DEMO) return demoDelay().then(() => demoUsers);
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
export function suggestedUsername(role: Pick<Role, "key" | "name"> | undefined) {
  if (!role) return "";
  if (isItRole(role)) return "admin";
  const byName: Record<string, string> = { bdm: "business_dev", coo: "coo", hr: "hr" };
  const name = role.name.trim().toLowerCase();
  return byName[name] ?? name.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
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
}): Promise<TeamUser> {
  if (!DEMO) return sendUser("", "POST", { ...input, person: null, mustChangePassword: true });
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
    person: null,
    lastActiveAt: null,
    status: "invited",
    twoStep: false,
  };
  demoUsers = [...demoUsers, added];
  return added;
}

/** Replaces their password with a new one-time password; their next sign-in asks them to choose their own. */
export async function setTemporaryPassword(id: string, temporaryPassword: string) {
  if (!DEMO)
    await adminJson(`/admin/users/${id}/temporary-password`, {
      method: "POST",
      body: json({ temporaryPassword }),
    });
}

export async function saveUserDetails(
  id: string,
  patch: { name: string; person: string | null },
) {
  return DEMO ? changeDemoUser(id, patch) : sendUser(`/${id}`, "PATCH", patch);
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

const VERBS: Record<string, string> = {
  publish: "Published",
  create: "Added",
  update: "Changed",
  delete: "Deleted",
  restore: "Restored",
  upload: "Uploaded",
  login: "Signed in",
  logout: "Signed out",
  invite: "Invited",
  deactivate: "Deactivated",
  reactivate: "Reactivated",
  export: "Exported",
  view: "Opened",
};

/** "pages.publish" on "Page" as "Published page". Unknown actions read as their own words. */
function describe(
  action: string,
  entity: string,
  meta: Record<string, unknown>,
) {
  const words = action.split(/[._]/);
  const verb = VERBS[words.at(-1) ?? ""];
  const what = entity.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  const name = [meta.title, meta.label, meta.reference, meta.key].find(
    (v) => typeof v === "string",
  );
  const done = verb
    ? /^Signed/.test(verb)
      ? verb
      : `${verb} ${what}`
    : `${words.join(" ")} (${what})`;
  const text = name ? `${done}: ${String(name)}` : done;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export async function listActivity(id: string, pageSize = 20): Promise<Activity[]> {
  if (DEMO) {
    return [
      { id: "x1", text: "Published page: home", at: daysAgo(0, 9, 40) },
      {
        id: "x2",
        text: "Uploaded media: luncheon-2025-hall.jpg",
        at: daysAgo(1, 14),
      },
      { id: "x3", text: "Signed in", at: daysAgo(1, 9) },
    ];
  }
  const { data } = await adminJson<{
    data: {
      id: string;
      action: string;
      entity: string;
      meta: Record<string, unknown>;
      at: string;
    }[];
  }>(`/admin/users/${id}/activity`, { query: { pageSize }, fresh: true });
  return data.map((a) => ({
    id: a.id,
    text: describe(a.action, a.entity, a.meta),
    at: a.at,
  }));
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

/** Adds a custom role, or changes one. */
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

/**
 * Changes what a role opens. The server's built-in roles (HR, at first) can't be changed, so for one of those
 * this makes a custom role with the same name and the new pages, and moves its people onto it.
 */
export async function changeRole(
  role: Role,
  input: { name: string; permissions: Permission[] },
  people: TeamUser[],
) {
  if (DEMO || !role.builtIn) return saveRole(role.key, input);
  await saveRole(null, input);
  const made = (await listRoles()).find((r) => !r.builtIn && sameName(r.name, input.name));
  if (!made) throw new Error("The new role wasn't found. Reload and try again.");
  for (const u of people.filter((p) => p.role === role.key))
    await changeUserRole(u.id, made.key, "Role made changeable");
}

export async function deleteRole(key: string) {
  if (DEMO) {
    demoRoles = demoRoles.filter((r) => r.key !== key);
    return;
  }
  await adminJson(`/admin/roles/${key}`, { method: "DELETE" });
}

// --- Activity log ------------------------------------------------------------------------------------------

/** One thing someone did, for the activity log. */
export type LogEntry = Activity & { userId: string; who: string; role: string };

const DEMO_LOG: [string, string, number, number, number][] = [
  // [user id, what they did, days ago, hour, minute]
  ["u2", "Published insight: Exemption from NDPC Registration Does Not Mean Exemption from Data Protection Compliance", 0, 10, 12],
  ["u2", "Uploaded media: GAID-Framework-Exemption.pdf", 0, 10, 4],
  ["u4", "Changed booking settings: Closed days", 0, 9, 41],
  ["u1", "Changed role: BDM", 0, 9, 15],
  ["u2", "Signed in", 0, 9, 2],
  ["u3", "Published career: Trainee Associate", 1, 16, 30],
  ["u4", "Exported subscribers", 1, 14, 5],
  ["u2", "Changed insight: Content Distribution in the Digital Age", 1, 11, 48],
  ["u1", "Changed shared block: Top bar", 2, 15, 20],
  ["u3", "Deleted career: Trainee Associate (closed role)", 3, 12, 0],
  ["u1", "Invited user: Chief Operating Officer", 4, 10, 30],
  ["u2", "Deleted media: luncheon-2024-hall.jpg", 5, 13, 10],
];

/**
 * Everything everyone did, newest first. The server records each action against the person who did it;
 * this gathers every account's record into one list. Nothing here can change or delete an entry.
 */
export async function listAllActivity(users: TeamUser[], roles: Role[]): Promise<LogEntry[]> {
  const roleOf = (u: TeamUser) => {
    const r = roles.find((x) => x.key === u.role);
    return r ? roleLabel(r) : "";
  };
  if (DEMO) {
    await demoDelay();
    return DEMO_LOG.flatMap(([userId, text, days, h, m], i) => {
      const u = users.find((x) => x.id === userId);
      return u ? [{ id: `log${i}`, userId, who: u.name, role: roleOf(u), text, at: daysAgo(days, h, m) }] : [];
    });
  }
  const lists = await Promise.all(
    users.map(async (u) =>
      (await listActivity(u.id, 100)).map((a) => ({ ...a, userId: u.id, who: u.name, role: roleOf(u) })),
    ),
  );
  return lists.flat().sort((a, b) => b.at.localeCompare(a.at));
}
