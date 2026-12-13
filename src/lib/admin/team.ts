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
  { key: "careers", label: "Careers", hint: "Jobs, applications and CVs" },
  { key: "media_library", label: "Media", hint: "Upload and change files" },
  {
    key: "users_roles_settings",
    label: "Users and settings",
    hint: "Users, roles, privacy and site settings",
  },
];

// --- Sample data -------------------------------------------------------------------------------------------

const role = (key: string, name: string, permissions: Permission[]): Role => ({
  key,
  name,
  permissions,
  builtIn: true,
  users: 0,
});

let demoRoles: Role[] = [
  role(
    "super_admin",
    "Super admin",
    PERMISSIONS.map((p) => p.key),
  ),
  role("comms_editor", "Communications editor", [
    "edit_pages",
    "publish_pages",
    "write_insights",
    "edit_any_profile",
    "media_library",
  ]),
  role("reviewer", "Reviewer", [
    "publish_pages",
    "approve_insights",
    "edit_own_profile",
  ]),
  role("author", "Author", [
    "write_insights",
    "edit_own_profile",
    "media_library",
  ]),
  role("intake", "Intake", ["bookings_messages"]),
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
  demoUser("u1", "Ada Nwosu", "ada", "comms_editor", 0, true),
  demoUser(
    "u2",
    "Dr. Babatunde Ajibade, SAN",
    "b.ajibade",
    "reviewer",
    1,
    true,
  ),
  demoUser("u3", "Dr. John Onyido", "j.onyido", "reviewer", 0),
  demoUser("u4", "Associate", "associate", "author", 3),
  demoUser("u5", "Intake officer", "intake", "intake", 0),
  demoUser("u6", "HR officer", "hr", "hr", 7, true),
  demoUser("u7", "IT lead", "it", "super_admin", 14, true),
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

/** Creates the account and emails them a link to choose a password. It works for 7 days. */
export async function inviteUser(input: {
  name: string;
  email: string;
  role: string;
  person: string | null;
}): Promise<TeamUser> {
  if (!DEMO) return sendUser("", "POST", input);
  if (
    demoUsers.some((u) => u.email?.toLowerCase() === input.email.toLowerCase())
  ) {
    throw new Error("Someone with that email is already a user.");
  }
  const invited: TeamUser = {
    ...input,
    id: demoId(),
    username: input.email.split("@")[0]!,
    lastActiveAt: null,
    status: "invited",
    twoStep: false,
  };
  demoUsers = [...demoUsers, invited];
  return invited;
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

export async function listActivity(id: string): Promise<Activity[]> {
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
  }>(`/admin/users/${id}/activity`, { query: { pageSize: 20 }, fresh: true });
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

/** Adds a custom role, or changes one. The built-in six can't be changed. */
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
