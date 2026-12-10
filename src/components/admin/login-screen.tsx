"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { AdminApiError } from "@/lib/admin/api";
import { useAdminAuth } from "@/components/admin/auth";

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "editor", label: "Editor" },
  { value: "hr", label: "HR" },
  { value: "business_dev", label: "Business development" },
];

/** Sign-in: one account per role, so the "username" is the role. Asks for a 2FA code when the API needs one. */
export function LoginScreen() {
  const { login } = useAdminAuth();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [totp, setTotp] = useState("");
  const [needsTotp, setNeedsTotp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username, password, needsTotp ? totp : undefined);
    } catch (err) {
      if (err instanceof AdminApiError && err.totpRequired) {
        setNeedsTotp(true);
        setError(needsTotp ? "That code didn't work. Try the newest one from your authenticator app." : null);
      } else if (err instanceof AdminApiError && err.status === 429) {
        setError("Too many attempts. Wait 15 minutes, then try again.");
      } else if (err instanceof AdminApiError && (err.status === 401 || err.status === 400)) {
        setError("That role and password don't match.");
      } else {
        setError("Couldn't reach the server. Check your connection and try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f6f5f1] px-4 py-12 font-sans text-ink">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-2xl border border-black/10 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-stone">SPA Ajibade Admin</p>
        <h1 className="mt-2 text-[28px] font-semibold leading-tight">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-stone">Manage the website, inbox and library.</p>

        <label className="mt-8 block text-sm font-medium" htmlFor="admin-role">
          Role
        </label>
        <select
          id="admin-role"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mt-2 h-11 w-full rounded-lg border border-black/15 bg-white px-3 text-[15px] outline-none focus:border-ink"
        >
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>

        <label className="mt-5 block text-sm font-medium" htmlFor="admin-password">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          autoComplete="current-password"
          required
          minLength={12}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-2 h-11 w-full rounded-lg border border-black/15 px-3 text-[15px] outline-none focus:border-ink"
        />

        {needsTotp && (
          <>
            <label className="mt-5 block text-sm font-medium" htmlFor="admin-totp">
              Authenticator code
            </label>
            <input
              id="admin-totp"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              required
              autoFocus
              value={totp}
              onChange={(e) => setTotp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="mt-2 h-11 w-full rounded-lg border border-black/15 px-3 text-[15px] tracking-[0.3em] outline-none focus:border-ink"
            />
            <p className="mt-2 text-xs text-stone">This account uses two-step sign-in.</p>
          </>
        )}

        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-ink text-[15px] font-medium text-white disabled:opacity-60"
        >
          {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Sign in
        </button>
      </form>
    </div>
  );
}
