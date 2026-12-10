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

export type UserRole = "admin" | "editor" | "hr" | "business_dev";

export type AdminUser = {
  id: string;
  username: string;
  name: string;
  email: string | null;
  roles: UserRole[];
  isActive: boolean;
  lastLoginAt: string | null;
};

export type PaginationMeta = { page: number; pageSize: number; total: number; totalPages: number };
export type Page<T> = { data: T[]; meta: PaginationMeta };

type LoginResult = { accessToken: string; expiresIn: number; user: AdminUser };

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
  /** Login answered "this account needs its 2FA code", as opposed to a wrong password. */
  get totpRequired() {
    return this.status === 401 && this.details.some((d) => /TOTP_REQUIRED/.test(`${d.path} ${d.message}`));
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

function url(path: string, query?: Record<string, string | number | undefined | null>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  const qs = params.toString();
  return `${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`;
}

async function toError(res: Response): Promise<AdminApiError> {
  const body = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string; details?: { path: string; message: string }[] } }
    | null;
  const e = body?.error;
  return new AdminApiError(e?.message || `Request failed (${res.status})`, res.status, e?.code, e?.details ?? []);
}

async function send(path: string, init: RequestInit & { query?: Record<string, string | number | undefined | null> }) {
  const { query, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (rest.body && !(rest.body instanceof FormData)) headers.set("Content-Type", "application/json");
  return fetch(url(path, query), { ...rest, headers, credentials: "include" });
}

/** Exchanges the refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<LoginResult | null> {
  if (DEMO) return demoDelay().then(() => demoSession);
  refreshing ??= (async () => {
    try {
      const res = await fetch(url("/admin/auth/refresh"), { method: "POST", credentials: "include" });
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const { data } = (await res.json()) as { data: LoginResult };
      accessToken = data.accessToken;
      return data;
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
  init: RequestInit & { query?: Record<string, string | number | undefined | null> } = {},
): Promise<Response> {
  let res = await send(path, init);
  if (res.status === 401) {
    const renewed = await refreshSession();
    if (!renewed) {
      listeners.forEach((fn) => fn(null));
      throw await toError(res);
    }
    res = await send(path, init);
  }
  if (!res.ok) throw await toError(res);
  return res;
}

export async function adminJson<T>(
  path: string,
  init: RequestInit & { query?: Record<string, string | number | undefined | null> } = {},
): Promise<T> {
  const res = await adminFetch(path, init);
  return (await res.json()) as T;
}

export async function login(username: string, password: string, totp?: string): Promise<AdminUser> {
  if (DEMO) return demoDelay().then(() => (demoSession = demoLogin()).user);
  const res = await fetch(url("/admin/auth/login"), {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(totp ? { username, password, totp } : { username, password }),
  });
  if (!res.ok) throw await toError(res);
  const { data } = (await res.json()) as { data: LoginResult };
  accessToken = data.accessToken;
  return data.user;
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
    listeners.forEach((fn) => fn(null));
  }
}

// --- Newsletter subscribers -------------------------------------------------------------------------------

export type Subscriber = {
  id: string;
  email: string;
  consent: { given: boolean; textVersion: string; at: string };
  subscribedAt: string;
};

export async function listSubscribers(query: { q?: string; page?: number; pageSize?: number }): Promise<Page<Subscriber>> {
  if (DEMO) {
    await demoDelay();
    const q = query.q?.toLowerCase() ?? "";
    const all = demoSubscribers.filter((s) => s.email.includes(q));
    const pageSize = query.pageSize ?? 9;
    const page = query.page ?? 1;
    return {
      data: all.slice((page - 1) * pageSize, page * pageSize),
      meta: { page, pageSize, total: all.length, totalPages: Math.ceil(all.length / pageSize) },
    };
  }
  return adminJson<Page<Subscriber>>("/admin/newsletter/subscribers", { query });
}

/** The whole list as CSV (email, subscribedAt), oldest first. Each export is audit-logged by the API. */
export async function exportSubscribers(): Promise<Blob> {
  if (DEMO) {
    const rows = [...demoSubscribers].reverse().map((s) => `${s.email},${s.subscribedAt}`);
    return new Blob([["email,subscribedAt", ...rows].join("\n")], { type: "text/csv" });
  }
  const res = await adminFetch("/admin/newsletter/subscribers/export");
  return res.blob();
}

export async function removeSubscriber(id: string) {
  if (DEMO) {
    await demoDelay();
    demoSubscribers = demoSubscribers.filter((s) => s.id !== id);
    return new Response(null, { status: 204 });
  }
  return adminFetch(`/admin/newsletter/subscribers/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// --- Demo mode (see lib/admin/demo.ts) --------------------------------------------------------------------

function demoLogin(): LoginResult {
  return {
    accessToken: "demo",
    expiresIn: 900,
    user: { id: "demo", username: "admin", name: "Demo Admin", email: "demo@spaajibade.com", roles: ["admin"], isActive: true, lastLoginAt: new Date().toISOString() },
  };
}

/** Demo mode starts signed in, so the screens open straight away; Sign out shows the login screen. */
let demoSession: LoginResult | null = DEMO ? demoLogin() : null;

const DEMO_NAMES = ["ada.okafor", "m.bello", "t.adewale", "k.nnamdi", "o.ade", "j.peters", "f.balogun", "c.eze", "s.danjuma", "b.oyelaran", "h.musa", "r.ogunleye", "e.chukwu", "a.lawal", "d.ibe", "p.agbaje", "y.sani", "n.okonkwo", "g.adeleke", "i.etim", "z.abubakar", "l.adebayo", "u.okafor", "w.james"];
let demoSubscribers: Subscriber[] = DEMO_NAMES.map((n, i) => {
  const at = daysAgo(i * 3 + 1, 10);
  return { id: `s${i}`, email: `${n}@example.com`, consent: { given: true, textVersion: "2026-10", at }, subscribedAt: at };
});
