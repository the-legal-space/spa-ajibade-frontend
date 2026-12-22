import { API_BASE_URL } from "@/lib/env";
import { DEMO, daysAgo, demoDelay } from "@/lib/admin/demo";

/**
 * Browser-side client for the CMS admin API (/api/v1/admin/*).
 *
 * Auth follows the API's contract: the login returns a short-lived access token, kept here in memory only
 * (never in storage), and sets a rotating refresh token as an httpOnly, SameSite=Strict cookie. Requests send
 * credentials so that cookie travels with /admin/auth/refresh; a 401 triggers one refresh and a retry.
 *
 * The refresh cookie only reaches the API from the same site, so staying signed in across reloads needs the
 * API at api.spaajibade.com. Against another host, a reload signs the user out.
 */

/** Built-in roles, plus any custom role made in Users & roles. Show and hide by permission, never by role. */
export type UserRole =
  | "super_admin"
  | "comms_editor"
  | "reviewer"
  | "author"
  | "intake"
  | "hr"
  | (string & {});

export type Permission =
  | "edit_pages"
  | "publish_pages"
  | "write_insights"
  | "approve_insights"
  | "edit_own_profile"
  | "edit_any_profile"
  | "bookings_messages"
  | "careers"
  | "media_library"
  | "users_roles_settings";

export type AdminUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  role: UserRole;
  roles: UserRole[];
  permissions: Permission[];
  person: string | null;
  status: "invited" | "active" | "deactivated";
  twoFactorEnabled: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  /** Set while they're still on a one-time password: the admin asks for a new one before anything else. */
  mustChangePassword?: boolean;
};

// The API may send a single role, a roles list, or both.
type RawUser = Partial<AdminUser> & { role?: UserRole; roles?: UserRole[] };

function normalizeUser(user: RawUser): AdminUser {
  const role = (user?.role ?? user?.roles?.[0] ?? "") as UserRole;
  const roles = Array.isArray(user?.roles) && user.roles.length ? (user.roles as UserRole[]) : role ? [role] : [];
  return { ...user, role, roles } as AdminUser;
}

export const can = (
  user: Pick<AdminUser, "permissions"> | null | undefined,
  p: Permission,
) => !!user?.permissions.includes(p);

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};
export type Page<T> = { data: T[]; meta: PaginationMeta };

type LoginResult = { accessToken: string; expiresIn: number; user: AdminUser };

/** The second step of a sign-in: a code from the authenticator, or (first sign-in) setting one up. */
export type LoginChallenge = {
  step: "two_factor" | "two_factor_setup";
  challengeToken: string;
  expiresIn: number;
  setup: { secret: string; otpauthUrl: string } | null;
};

export class AdminApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
    public details: { path: string; message: string }[] = [],
  ) {
    super(message);
    this.name = "AdminApiError";
  }
  /** Someone else saved first (409), or the save was sent without its revision (428). */
  get isConflict() {
    return this.status === 409 || this.status === 428;
  }
}

let accessToken: string | null = null;
let refreshing: Promise<LoginResult | null> | null = null;
const listeners = new Set<(user: AdminUser | null) => void>();

/** Lets the auth provider hear when a session ends mid-use (refresh refused). */
export function onSessionChange(fn: (user: AdminUser | null) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

function url(
  path: string,
  query?: Record<string, string | number | undefined | null>,
) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {}))
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
}

async function toError(res: Response): Promise<AdminApiError> {
  const body = (await res.json().catch(() => null)) as {
    error?: {
      code?: string;
      message?: string;
      details?: { path: string; message: string }[];
    };
  } | null;
  const e = body?.error;
  return new AdminApiError(
    e?.message || `Request failed (${res.status})`,
    res.status,
    e?.code,
    Array.isArray(e?.details) ? e.details : [],
  );
}

async function send(
  path: string,
  init: RequestInit & {
    query?: Record<string, string | number | undefined | null>;
  },
) {
  const { query, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (rest.body && !(rest.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  return fetch(url(path, query), { ...rest, headers, credentials: "include" });
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<LoginResult | null> {
  if (DEMO) return demoDelay().then(() => demoSession);
  refreshing ??= (async () => {
    try {
      const res = await fetch(url("/admin/auth/refresh"), {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const { data } = (await res.json()) as { data: LoginResult };
      accessToken = data.accessToken;
      return { ...data, user: normalizeUser(data.user) };
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** An authenticated admin request. On 401 it refreshes once and retries; if that fails the session ends. */
export async function adminFetch(
  path: string,
  init: RequestInit & {
    query?: Record<string, string | number | undefined | null>;
  } = {},
): Promise<Response> {
  const write = (init.method ?? "GET").toUpperCase() !== "GET";
  if (write) clearAdminCache(path);
  try {
    return await sendWithRefresh(path, init);
  } finally {
    if (write) clearAdminCache(path);
  }
}

async function sendWithRefresh(
  path: string,
  init: RequestInit & {
    query?: Record<string, string | number | undefined | null>;
  },
) {
  let res = await send(path, init);
  if (res.status === 401) {
    const renewed = await refreshSession();
    if (!renewed) {
      clearAdminCache();
      listeners.forEach((fn) => fn(null));
      throw await toError(res);
    }
    res = await send(path, init);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

// --- Read cache ---------------------------------------------------------------------------------------------
//
// Admin reads are kept in memory for five minutes, so moving between screens is instant and the API isn't asked
// for the same list twice. Identical reads in flight share one request. Any write (PUT, POST, PATCH, DELETE),
// successful or not, drops the cached reads of what it touched, so a save, a publish or a "someone else saved
// first" reload always fetches fresh. Signing in or out empties it. Nothing is stored on disk.

const CACHE_MS = 5 * 60_000;
const cache = new Map<string, { at: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
/** Bumped on every clear, so a read that started before a write can't put stale data back. */
let generation = 0;

/** "/admin/pages/home/publish" → "/admin/pages"; "/admin/content/people/1" → "/admin/content/people". */
function cacheRoot(path: string) {
  const parts = path.split("?")[0]!.split("/").filter(Boolean);
  return `/${parts.slice(0, parts[1] === "content" ? 3 : 2).join("/")}`;
}
/** Drops cached reads under a path's area (all of them with no path). */
export function clearAdminCache(path?: string) {
  generation++;
  if (!path) return void (cache.clear(), inflight.clear());
  const root = `${API_BASE_URL}${cacheRoot(path)}`;
  const under = (k: string) =>
    k === root || k.startsWith(`${root}/`) || k.startsWith(`${root}?`);
  for (const k of [...cache.keys()]) if (under(k)) cache.delete(k);
  for (const k of [...inflight.keys()]) if (under(k)) inflight.delete(k);
}

export async function adminJson<T>(
  path: string,
  init: RequestInit & {
    query?: Record<string, string | number | undefined | null>;
    fresh?: boolean;
  } = {},
): Promise<T> {
  const { fresh, ...rest } = init;
  const method = (rest.method ?? "GET").toUpperCase();
  if (method !== "GET" || path.startsWith("/admin/auth")) {
    const res = await adminFetch(path, rest);
    // Deleting answers 204, with nothing to read.
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }
  const key = url(path, rest.query);
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS)
    return structuredClone(hit.data) as T;
  let pending = inflight.get(key);
  if (!pending) {
    const gen = generation;
    const p: Promise<unknown> = adminFetch(path, rest)
      .then((res) => res.json())
      .then((data) => {
        if (gen === generation) cache.set(key, { at: Date.now(), data });
        return data;
      })
      .finally(() => inflight.get(key) === p && inflight.delete(key));
    pending = p;
    inflight.set(key, p);
  }
  return structuredClone(await pending) as T;
}

/**
 * Step one of signing in. The original accounts (admin, editor, hr, business_dev) use their username; invited
 * people use their email. Returns the user, or a challenge when the account needs a two-step code (or has to set
 * two-step up). A trusted device skips the challenge.
 */
let demoChallenge: (LoginChallenge & { kind: "two_factor" | "two_factor_setup" }) | null = null;

export async function login(
  identifier: string,
  password: string,
  keepSignedIn: boolean,
): Promise<{ user: AdminUser } | { challenge: LoginChallenge }> {
  if (DEMO) {
    await demoDelay();
    const id = identifier.trim().toLowerCase();
    if (!id || !password) throw new AdminApiError("That username or email and password don't match.", 401);
    const wantsChallenge = id === "setup" || id === "2fa" || password === "2fa" || password === "setup";
    if (wantsChallenge) {
      const setup = id === "setup" || password === "setup";
      demoChallenge = {
        step: setup ? "two_factor_setup" : "two_factor",
        challengeToken: "demo-challenge",
        expiresIn: 300,
        setup: setup ? { secret: "JBSWY3DPEHPK3PXP", otpauthUrl: "otpauth://totp/SPA%20Ajibade:demo?secret=JBSWY3DPEHPK3PXP&issuer=SPA%20Ajibade" } : null,
        kind: setup ? "two_factor_setup" : "two_factor",
      };
      void keepSignedIn;
      return { challenge: demoChallenge };
    }
    // Demo: the preset first-time password ("welcome") leads to the "choose your own password" screen.
    demoSession = demoLogin(password.trim().toLowerCase() === "welcome");
    return { user: demoSession.user };
  }
  const id = identifier.trim();
  const res = await fetch(url("/admin/auth/login"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(id.includes("@") ? { email: id } : { username: id }),
      password,
      keepSignedIn,
    }),
  });
  if (!res.ok) throw await toError(res);
  const { data } = (await res.json()) as { data: LoginResult | LoginChallenge };
  if ("challengeToken" in data) return { challenge: data };
  clearAdminCache();
  accessToken = data.accessToken;
  return { user: normalizeUser((data as LoginResult).user) };
}

/** Step two: a 6-digit code (or a backup code). For a set-up challenge the answer carries 10 backup codes, shown once. */
export async function verifyLogin(input: {
  challengeToken: string;
  code?: string;
  backupCode?: string;
  trustDevice?: boolean;
}) {
  if (DEMO) {
    await demoDelay();
    if (!demoChallenge || input.challengeToken !== demoChallenge.challengeToken) {
      throw new AdminApiError("That sign-in expired. Start again with your password.", 401);
    }
    const value = (input.code ?? input.backupCode ?? "").trim();
    if (value.length < 6) throw new AdminApiError("That code didn't work. Try the newest one from your authenticator app.", 401);
    demoSession = demoLogin();
    const backupCodes = demoChallenge.kind === "two_factor_setup"
      ? ["ABCDE-12345", "FGHIJ-67890", "KLMNO-24680", "PQRST-13579", "UVWXY-11223", "ZABCD-44556", "EFGHI-77889", "JKLMN-99001", "OPQRS-22334", "TUVWX-55667"]
      : null;
    demoChallenge = null;
    return { user: demoSession.user, backupCodes };
  }
  const body: Record<string, unknown> = { challengeToken: input.challengeToken };
  if (input.code) body.code = input.code;
  if (input.backupCode) body.backupCode = input.backupCode;
  if (input.trustDevice !== undefined) body.trustDevice = input.trustDevice;
  const res = await fetch(url("/admin/auth/login/verify"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw await toError(res);
  const { data } = (await res.json()) as {
    data: LoginResult & { backupCodes: string[] | null };
  };
  clearAdminCache();
  accessToken = data.accessToken;
  return { user: normalizeUser(data.user), backupCodes: data.backupCodes };
}

export async function logout() {
  if (DEMO) {
    demoSession = null;
    listeners.forEach((fn) => fn(null));
    return;
  }
  try {
    await send("/admin/auth/logout", { method: "POST" });
  } finally {
    accessToken = null;
    clearAdminCache();
    listeners.forEach((fn) => fn(null));
  }
}

export async function checkAuthLink(token: string) {
  if (DEMO) {
    await demoDelay();
    return { valid: true, email: "demo@spaajibade.com", name: "Demo User" };
  }
  const { data } = await adminJson<{ data: { valid: boolean; email?: string; name?: string } }>(
    "/admin/auth/links/check",
    { method: "POST", body: json({ token }) },
  );
  return data;
}

export async function acceptInvitation(token: string, password: string) {
  if (DEMO) {
    await demoDelay();
    return { ok: true };
  }
  const { data } = await adminJson<{ data: { ok: boolean } }>("/admin/auth/invitations/accept", {
    method: "POST",
    body: json({ token, password }),
  });
  return data;
}

export async function forgotPassword(email: string) {
  if (DEMO) {
    await demoDelay();
    return { ok: true };
  }
  const { data } = await adminJson<{ data: { ok: boolean } }>("/admin/auth/password/forgot", {
    method: "POST",
    body: json({ email }),
  });
  return data;
}

export async function resetPassword(token: string, password: string) {
  if (DEMO) {
    await demoDelay();
    return { ok: true };
  }
  const { data } = await adminJson<{ data: { ok: boolean } }>("/admin/auth/password/reset", {
    method: "POST",
    body: json({ token, password }),
  });
  return data;
}

export async function getMe() {
  if (DEMO) {
    await demoDelay();
    if (!demoSession) throw new AdminApiError("Not signed in.", 401);
    return demoSession.user;
  }
  const { data } = await adminJson<{ data: AdminUser }>("/admin/auth/me");
  return normalizeUser(data);
}

export async function updateMe(patch: Partial<Pick<AdminUser, "name" | "email">>) {
  if (DEMO) {
    await demoDelay();
    if (!demoSession) throw new AdminApiError("Not signed in.", 401);
    demoSession = { ...demoSession, user: normalizeUser({ ...demoSession.user, ...patch }) };
    return demoSession.user;
  }
  const { data } = await adminJson<{ data: AdminUser }>("/admin/auth/me", {
    method: "PATCH",
    body: json(patch),
  });
  return normalizeUser(data);
}

export async function changePassword(currentPassword: string, newPassword: string) {
  if (DEMO) {
    await demoDelay();
    if (!currentPassword || !newPassword) throw new AdminApiError("Password is required.", 400);
    if (demoSession) demoSession.user.mustChangePassword = false;
    return { ok: true };
  }
  const { data } = await adminJson<{ data: { ok: boolean } }>("/admin/auth/password", {
    method: "POST",
    body: json({ currentPassword, newPassword }),
  });
  return data;
}

export async function setupTwoFactor(password: string) {
  if (DEMO) {
    await demoDelay();
    return { secret: "JBSWY3DPEHPK3PXP", otpauthUrl: "otpauth://totp/SPA%20Ajibade:demo?secret=JBSWY3DPEHPK3PXP&issuer=SPA%20Ajibade" };
  }
  const { data } = await adminJson<{ data: { secret: string; otpauthUrl: string } }>("/admin/auth/two-factor/setup", {
    method: "POST",
    body: json({ password }),
  });
  return data;
}

export async function enableTwoFactor(code: string) {
  if (DEMO) {
    await demoDelay();
    return ["ABCDE-12345", "FGHIJ-67890", "KLMNO-24680", "PQRST-13579", "UVWXY-11223", "ZABCD-44556", "EFGHI-77889", "JKLMN-99001", "OPQRS-22334", "TUVWX-55667"];
  }
  const { data } = await adminJson<{ data: { backupCodes: string[] } | string[] }>("/admin/auth/two-factor/enable", {
    method: "POST",
    body: json({ code }),
  });
  return Array.isArray(data) ? data : data.backupCodes;
}

export async function regenerateBackupCodes() {
  if (DEMO) {
    await demoDelay();
    return ["ABCDE-12345", "FGHIJ-67890", "KLMNO-24680", "PQRST-13579", "UVWXY-11223", "ZABCD-44556", "EFGHI-77889", "JKLMN-99001", "OPQRS-22334", "TUVWX-55667"];
  }
  const { data } = await adminJson<{ data: { backupCodes: string[] } | string[] }>("/admin/auth/two-factor/backup-codes", {
    method: "POST",
  });
  return Array.isArray(data) ? data : data.backupCodes;
}

export type NotificationPreferences = {
  new_booking: boolean;
  review_requested: boolean;
  comment_mention: boolean;
  upload_failed: boolean;
};

const DEMO_NOTIFICATION_PREFS: NotificationPreferences = {
  new_booking: true,
  review_requested: true,
  comment_mention: true,
  upload_failed: true,
};

export async function getNotificationPreferences() {
  if (DEMO) {
    await demoDelay();
    return { ...DEMO_NOTIFICATION_PREFS };
  }
  const { data } = await adminJson<{ data: NotificationPreferences }>("/admin/me/notification-preferences");
  return data;
}

export async function saveNotificationPreferences(prefs: NotificationPreferences) {
  if (DEMO) {
    await demoDelay();
    Object.assign(DEMO_NOTIFICATION_PREFS, prefs);
    return { ...DEMO_NOTIFICATION_PREFS };
  }
  const { data } = await adminJson<{ data: NotificationPreferences }>("/admin/me/notification-preferences", {
    method: "PUT",
    body: json(prefs),
  });
  return data;
}

// --- Editing: revisions, drafts, publishing and versions (same for every editable thing) --------------------

/** Every admin read carries these; send `revision` back as If-Match on save. */
export type DraftState = {
  hasDraft: boolean;
  savedAt: string | null;
  savedBy: string | null;
  scheduledFor: string | null;
};
export type Editable = {
  id: string;
  revision: number;
  draftState?: DraftState;
  _expanded?: Record<string, Expanded>;
};
export type Expanded =
  | { kind: "media"; url: string; alt: string }
  | { kind: "person"; displayName: string };
export type VersionSummary = {
  number: number;
  publishedAt: string;
  publishedBy: { name?: string; username?: string } | null;
  note: string | null;
};

/** Fields the API owns: never sent back in a save. */
const READ_ONLY = [
  "id",
  "revision",
  "createdAt",
  "updatedAt",
  "_expanded",
  "draftState",
  "approval",
  "publishedAt",
  "leftAt",
  "closed",
];
export function toWriteBody<T extends object>(
  doc: T,
  extraReadOnly: string[] = [],
) {
  const body = { ...doc } as Record<string, unknown>;
  for (const k of [...READ_ONLY, ...extraReadOnly]) delete body[k];
  return body;
}

const json = (body: unknown) => JSON.stringify(body);

/** Saves a draft. Sends the revision it was read at; a 409 means someone else saved first. */
export async function saveDoc<T extends Editable>(
  path: string,
  doc: T,
  extraReadOnly: string[] = [],
  method: "PUT" | "PATCH" = "PUT",
) {
  const { data } = await adminJson<{ data: T }>(path, {
    method,
    headers: { "If-Match": String(doc.revision) },
    body: json(toWriteBody(doc, extraReadOnly)),
  });
  return data;
}
export async function publishDoc<T>(
  path: string,
  opts: { at?: string; note?: string } = {},
) {
  const { data } = await adminJson<{ data: T }>(`${path}/publish`, {
    method: "POST",
    body: json({ at: opts.at ?? null, note: opts.note ?? null }),
  });
  return data;
}
export async function discardDraft<T>(path: string): Promise<T> {
  const { data } = await adminJson<{ data: T }>(`${path}/draft`, {
    method: "DELETE",
  });
  return data as T;
}
export async function listVersions(path: string) {
  const { data } = await adminJson<{ data: VersionSummary[] }>(
    `${path}/versions`,
    { query: { pageSize: 50 } },
  );
  return data;
}
export async function getVersion<T>(path: string, n: number) {
  const { data } = await adminJson<{ data: T }>(`${path}/versions/${n}`);
  return data;
}
/** Restore a published version as live. */
export async function restoreVersion<T>(path: string, n: number) {
  const { data } = await adminJson<{ data: T }>(
    `${path}/versions/${n}/restore`,
    { method: "POST" },
  );
  return data;
}

// --- Newsletter subscribers -------------------------------------------------------------------------------

export type Subscriber = {
  id: string;
  email: string;
  status: "subscribed" | "unsubscribed";
  /** The page they signed up on. */
  signedUpOn: string | null;
  consent: { given: boolean; textVersion: string; at: string };
  subscribedAt: string;
  unsubscribedAt: string | null;
};
export type SubscriberFilter =
  | "subscribed"
  | "unsubscribed"
  | "joined_this_month";
export type SubscriberPage = Page<Subscriber> & {
  meta: {
    counts: {
      subscribed: number;
      unsubscribed: number;
      joinedThisMonth: number;
      joinedSinceLastExport: number;
    };
    lastExportAt: string | null;
  };
};
export type ExportWho = "subscribed" | "since_last_export" | "everyone";

const thisMonth = (s: Subscriber) =>
  s.subscribedAt.slice(0, 7) === new Date().toISOString().slice(0, 7);
const isSubscribed = (s: Subscriber) => s.status === "subscribed";

export async function listSubscribers(query: {
  q?: string;
  filter: SubscriberFilter;
  page: number;
  pageSize: number;
}): Promise<SubscriberPage> {
  if (!DEMO)
    return adminJson<SubscriberPage>("/admin/newsletter/subscribers", {
      query,
      fresh: true,
    });
  await demoDelay();
  const { q = "", filter, page, pageSize } = query;
  const found = demoSubscribers
    .filter((s) => s.email.includes(q.toLowerCase()))
    .filter((s) =>
      filter === "joined_this_month" ? thisMonth(s) : s.status === filter,
    );
  return {
    data: found.slice((page - 1) * pageSize, page * pageSize),
    meta: {
      page,
      pageSize,
      total: found.length,
      totalPages: Math.ceil(found.length / pageSize),
      counts: {
        subscribed: demoSubscribers.filter(isSubscribed).length,
        unsubscribed: demoSubscribers.filter((s) => !isSubscribed(s)).length,
        joinedThisMonth: demoSubscribers.filter(thisMonth).length,
        joinedSinceLastExport: 3,
      },
      lastExportAt: daysAgo(9, 10),
    },
  };
}

/** The list as a spreadsheet, for the email platform. The API logs each export. */
export async function exportSubscribers(who: ExportWho): Promise<Blob> {
  if (DEMO) {
    const list = [...demoSubscribers]
      .reverse()
      .filter((s) => who === "everyone" || isSubscribed(s));
    const rows = list.map(
      (s) => `${s.email},${s.subscribedAt},${s.signedUpOn ?? ""}`,
    );
    return new Blob([["email,joined,signedUpOn", ...rows].join("\n")], {
      type: "text/csv",
    });
  }
  const res = await adminFetch("/admin/newsletter/subscribers/export", {
    query: { who },
  });
  return res.blob();
}

/** Removes someone for good. The API keeps a fingerprint so the address can't be added again. */
export async function removeSubscriber(id: string, note: string) {
  if (DEMO) {
    await demoDelay();
    demoSubscribers = demoSubscribers.filter((s) => s.id !== id);
    return;
  }
  const body = note.trim() ? json({ note: note.trim() }) : undefined;
  await adminFetch(`/admin/newsletter/subscribers/${encodeURIComponent(id)}`, {
    method: "DELETE",
    body,
  });
}

// --- Demo mode (see lib/admin/demo.ts) --------------------------------------------------------------------

function demoLogin(mustChangePassword = false): LoginResult {
  return {
    accessToken: "demo",
    expiresIn: 900,
    user: {
      id: "demo",
      username: "admin",
      name: "Demo Admin",
      email: "demo@spaajibade.com",
      role: "super_admin",
      roles: ["super_admin"],
      permissions: [
        "edit_pages",
        "publish_pages",
        "write_insights",
        "approve_insights",
        "edit_own_profile",
        "edit_any_profile",
        "bookings_messages",
        "careers",
        "media_library",
        "users_roles_settings",
      ],
      person: null,
      status: "active",
      twoFactorEnabled: true,
      isActive: true,
      lastLoginAt: new Date().toISOString(),
      mustChangePassword,
    },
  };
}

/** Demo mode starts signed in, so the screens open straight away; Sign out shows the login screen. */
let demoSession: LoginResult | null = DEMO ? demoLogin() : null;

const DEMO_NAMES = [
  "ada.okafor",
  "m.bello",
  "t.adewale",
  "k.nnamdi",
  "o.ade",
  "j.peters",
  "f.balogun",
  "c.eze",
  "s.danjuma",
  "b.oyelaran",
  "h.musa",
  "r.ogunleye",
  "e.chukwu",
  "a.lawal",
  "d.ibe",
  "p.agbaje",
  "y.sani",
  "n.okonkwo",
  "g.adeleke",
  "i.etim",
  "z.abubakar",
  "l.adebayo",
  "u.okafor",
  "w.james",
];
let demoSubscribers: Subscriber[] = DEMO_NAMES.map((n, i) => {
  const at = daysAgo(i * 3 + 1, 10);
  const left = i % 8 === 5;
  return {
    id: `s${i}`,
    email: `${n}@example.com`,
    status: left ? "unsubscribed" : "subscribed",
    signedUpOn: i % 2 ? "/insights" : "/",
    consent: { given: true, textVersion: "2026-10", at },
    subscribedAt: at,
    unsubscribedAt: left ? daysAgo(1, 9) : null,
  };
});
