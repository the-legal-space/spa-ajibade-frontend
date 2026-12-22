"use client";

import { useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { AdminApiError, type LoginChallenge } from "@/lib/admin/api";
import { useAdminAuth } from "@/components/admin/auth";

const input = "mt-2 h-11 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 text-[15px] outline-none focus:border-cobalt/50";

function errorFor(err: unknown, step: "password" | "code") {
  if (!(err instanceof AdminApiError)) return "Couldn't reach the server. Check your connection and try again.";
  if (err.status === 429) return "Too many attempts. Wait 15 minutes, then try again.";
  if (err.status === 403) return "This account has been deactivated. Ask an admin to turn it back on.";
  if (step === "code") return err.status === 401 && /expired|burn|start/i.test(err.message) ? "That sign-in expired. Start again with your password." : "That code didn't work. Try the newest one from your authenticator app.";
  if (err.status === 401 || err.status === 400) return "That username or email and password don't match.";
  return err.message;
}

/**
 * Sign-in: username (the original accounts) or email (invited people), password and "Keep me signed in".
 * Asks for a two-step code only when the API sends a challenge; a first sign-in may have to set two-step up.
 */
export function LoginScreen() {
  const { login, verify, finish } = useAdminAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keep, setKeep] = useState(false);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const c = await login(identifier, password, keep);
      if (c) setChallenge(c);
    } catch (err) {
      setError(errorFor(err, "password"));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    if (!challenge) return;
    setBusy(true);
    setError(null);
    try {
      const codes = await verify({ challengeToken: challenge.challengeToken, ...(useBackup ? { backupCode: code.trim() } : { code }) });
      if (codes) setBackupCodes(codes);
    } catch (err) {
      const msg = errorFor(err, "code");
      if (/Start again/.test(msg)) {
        setChallenge(null);
        setCode("");
      }
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  const shell = (children: React.ReactNode, onSubmit?: (e: React.FormEvent) => void) => (
    <div className="flex min-h-dvh items-center justify-center bg-[#f5f7fa] px-4 py-12 font-sans text-ink">
      <form onSubmit={onSubmit ?? ((e) => e.preventDefault())} className="w-full max-w-[400px] rounded-2xl border border-[#e4e7ec] bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-stone">SPA Ajibade Admin</p>
        {children}
        {error && (
          <p role="alert" className="mt-5 rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
      </form>
    </div>
  );
  const submit = (label: string) => (
    <button type="submit" disabled={busy} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-cobalt text-[15px] font-medium text-white hover:bg-cobalt-600 disabled:opacity-60 enabled:hover:bg-cobalt-600">
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {label}
    </button>
  );

  if (backupCodes)
    return shell(
      <>
        <h1 className="mt-2 text-[28px] font-semibold leading-tight">Save your backup codes</h1>
        <p className="mt-2 text-sm leading-6 text-stone">If you lose your phone, each code signs you in once. They won&apos;t be shown again, so copy them somewhere safe now.</p>
        <ul className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#f5f7fa] p-4 font-mono text-sm">
          {backupCodes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <button type="button" onClick={() => navigator.clipboard?.writeText(backupCodes.join("\n"))} className="mt-3 text-sm font-medium underline hover:opacity-70">
          Copy codes
        </button>
        <button type="button" onClick={finish} className="mt-6 flex h-11 w-full items-center justify-center rounded-xl bg-cobalt text-[15px] font-medium text-white enabled:hover:bg-cobalt-600">
          I&apos;ve saved them
        </button>
      </>,
    );

  if (challenge) {
    const setup = challenge.step === "two_factor_setup" ? challenge.setup : null;
    return shell(
      <>
        <h1 className="mt-2 text-[28px] font-semibold leading-tight">{setup ? "Set up two-step sign-in" : "Enter your code"}</h1>
        {setup ? (
          <>
            <p className="mt-2 text-sm leading-6 text-stone">Add this account to an authenticator app (Google Authenticator, Microsoft Authenticator or 1Password), then type the 6-digit code it shows.</p>
            <a href={setup.otpauthUrl} className="mt-4 block text-sm font-medium underline hover:opacity-70">
              Open in my authenticator app (on this phone)
            </a>
            <p className="mt-3 text-xs text-stone">Or type this key into the app:</p>
            <p className="mt-1 break-all rounded-lg bg-[#f5f7fa] px-3 py-2 font-mono text-sm">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</p>
          </>
        ) : (
          <p className="mt-2 text-sm leading-6 text-stone">{useBackup ? "Type one of your backup codes. Each one works once." : "Open your authenticator app and type the 6-digit code for SPA Ajibade."}</p>
        )}
        <label className="mt-6 block text-sm font-medium" htmlFor="admin-code">
          {useBackup ? "Backup code" : "6-digit code"}
        </label>
        <input
          id="admin-code"
          inputMode={useBackup ? "text" : "numeric"}
          autoComplete="one-time-code"
          required
          autoFocus
          value={code}
          onChange={(e) => setCode(useBackup ? e.target.value : e.target.value.replace(/\D/g, "").slice(0, 6))}
          className={`${input} ${useBackup ? "" : "tracking-[0.3em]"}`}
        />
        {submit(setup ? "Turn on and sign in" : "Sign in")}
        <div className="mt-4 flex justify-between text-sm">
          <button type="button" className="text-stone underline hover:text-ink" onClick={() => (setChallenge(null), setCode(""), setError(null))}>
            Back
          </button>
          {!setup && (
            <button type="button" className="text-stone underline hover:text-ink" onClick={() => (setUseBackup(!useBackup), setCode(""))}>
              {useBackup ? "Use the authenticator code" : "Use a backup code"}
            </button>
          )}
        </div>
      </>,
      submitCode,
    );
  }

  return shell(
    <>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight">Sign in</h1>
      <p className="mt-2 text-sm leading-6 text-stone">Manage the website, inbox and library.</p>
      <label className="mt-8 block text-sm font-medium" htmlFor="admin-id">
        Email or username
      </label>
      <input id="admin-id" autoComplete="username" required autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={input} />
      <label className="mt-5 block text-sm font-medium" htmlFor="admin-password">
        Password
      </label>
      <div className="relative">
        <input
          id="admin-password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={`${input} pr-11`}
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          aria-label={showPassword ? "Hide password" : "Show password"}
          aria-pressed={showPassword}
          className="absolute right-1 top-2 grid size-11 place-items-center rounded-lg text-stone hover:text-ink"
        >
          {showPassword ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-[#1464f4]" />
        Keep me signed in for 30 days
      </label>
      {submit("Sign in")}
    </>,
    submitPassword,
  );
}
