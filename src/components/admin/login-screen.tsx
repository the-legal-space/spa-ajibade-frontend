"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { AdminApiError, changePassword, checkAuthLink, forgotPassword, resetPassword, type LoginChallenge } from "@/lib/admin/api";
import { useAdminAuth } from "@/components/admin/auth";
import { PASSWORD_RULE, SIGN_IN_ROLES, passwordProblem } from "@/lib/admin/passwords";
import { cn } from "@/lib/utils";

const input =
  "mt-2 h-11 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 text-[15px] outline-none placeholder:text-[#98a2b3] focus:border-[#526d80]/60";
const label = "block text-sm font-medium text-ink";
const linkClass = "text-sm font-medium text-[#526d80] hover:underline";

const OTHER = "__other";
const LAST_ROLE = "spa-admin-last-role";

function errorFor(err: unknown, step: "password" | "code") {
  if (!(err instanceof AdminApiError)) return "Couldn't reach the server. Check your connection and try again.";
  if (err.status === 429) return "Too many attempts. Wait 15 minutes, then try again.";
  if (err.status === 403) return "This account has been turned off. Ask the IT manager to turn it back on.";
  if (step === "code") return err.status === 401 && /expired|burn|start/i.test(err.message) ? "That sign-in expired. Start again with your password." : "That code didn't work. Try the newest one from your authenticator app.";
  if (err.status === 401 || err.status === 400) return "That password doesn't match. Check the role you picked, and try again.";
  return err.message;
}

/** What the photo panel says beside each step. */
const PANELS = {
  signIn: {
    eyebrow: "SPA Ajibade Admin",
    title: "Every page of spaajibade.com, managed from one place.",
    body: "Edit pages, people, practice areas and insights, preview them as visitors will see them, and publish when they are ready.",
  },
  recovery: {
    eyebrow: "Account recovery",
    title: "Back into the admin in about two minutes.",
    body: "The IT manager can give you a new one-time password. Once you save a new password, the old one stops working.",
  },
  twoStep: {
    eyebrow: "Two-step verification",
    title: "A second check keeps the firm's website safe.",
    body: "Accounts with two-step on confirm sign-in with a code from an authenticator app, so a password alone cannot change the live site.",
  },
  reset: {
    eyebrow: "Account recovery",
    title: "Choose a new password.",
    body: "The old password stops working once you save, and every device that was signed in is signed out.",
  },
  firstPassword: {
    eyebrow: "First sign-in",
    title: "Make the account yours.",
    body: "Choose a password only you know. The one-time password from the IT manager stops working once you save.",
  },
} as const;

/**
 * Every sign-in step: the firm's photo panel on the left (hidden on small screens), the step on the right, and
 * the footer under it.
 */
function Shell({
  panel,
  children,
  error,
  onSubmit,
}: {
  panel: keyof typeof PANELS;
  children: React.ReactNode;
  error?: string | null;
  onSubmit?: (e: React.FormEvent) => void;
}) {
  const p = PANELS[panel];
  return (
    <div className="grid min-h-dvh bg-[#fbfaf8] font-sans text-ink lg:h-dvh lg:min-h-[640px] lg:grid-cols-[minmax(0,54%)_minmax(0,1fr)] lg:p-4">
      <aside className="hidden min-h-0 flex-col rounded-[20px] bg-[#526d80] p-6 text-white lg:flex">
        <img src="/admin/logo.png" alt="SPA Ajibade & Co." width={194} height={28} className="h-auto w-[194px] brightness-0 invert" />
        <p className="mt-10 text-xs font-medium uppercase tracking-[0.08em] text-white/85 [@media(max-height:800px)]:mt-6">{p.eyebrow}</p>
        <h2 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-[-0.015em] xl:text-[34px] [@media(max-height:800px)]:text-[28px]">{p.title}</h2>
        <p className="mt-4 text-[15px] leading-6 text-white/85 [@media(max-height:800px)]:mt-3 [@media(max-height:800px)]:text-sm [@media(max-height:800px)]:leading-[22px]">{p.body}</p>
        {/* The photo fills the space; when it must be cropped, it loses the table at the bottom, never the statue's head. */}
        <div className="mt-6 min-h-0 flex-1">
          <img src="/admin/sign-in.jpg" alt="" width={1960} height={1300} className="size-full rounded-xl object-cover object-[50%_10%]" />
        </div>
        <div className="mt-6 flex items-center justify-between border-t border-white/20 pt-6 text-[15px] leading-none">
          <span className="flex gap-6">
            <span>Lagos</span>
            <span>Abuja</span>
            <span>Ibadan</span>
          </span>
          <span className="text-xs uppercase tracking-[0.08em] text-white/85">Counsel since 1967</span>
        </div>
      </aside>

      {/* One column, one width: the form and the footer share the same left and right edges. The footer sits on the
          same line as the panel's "Lagos · Abuja · Ibadan". */}
      <main className="mx-auto flex min-h-dvh w-full max-w-[400px] flex-col px-5 pb-6 pt-10 lg:min-h-0 lg:px-0 lg:pb-6">
        <div className="flex flex-1 items-center">
          <form onSubmit={onSubmit ?? ((e) => e.preventDefault())} className="w-full">
            <img src="/admin/logo.png" alt="SPA Ajibade & Co." width={180} height={26} className="mb-10 h-auto w-[180px] lg:hidden" />
            {children}
            {error && (
              <p role="alert" className="mt-5 rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
          </form>
        </div>
        <footer className="mt-10 flex items-center justify-between gap-4 text-[13px] leading-6 text-stone">
          <span>© {new Date().getFullYear()} S.P.A. Ajibade &amp; Co. Staff access only.</span>
          <Link href="/privacy" className="hover:text-ink">
            Privacy Policy
          </Link>
        </footer>
      </main>
    </div>
  );
}

function Heading({ title, sub }: { title: string; sub?: React.ReactNode }) {
  return (
    <>
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.01em]">{title}</h1>
      {sub && <p className="mt-2 text-[15px] leading-6 text-stone">{sub}</p>}
    </>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: React.ReactNode }) {
  return (
    <button type="submit" disabled={busy} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-action text-[15px] font-medium text-white disabled:opacity-60 enabled:hover:bg-action-hover">
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  autoFocus,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${input} pr-11`}
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        className="absolute right-0 top-2 grid size-11 place-items-center rounded-lg text-stone hover:text-ink"
      >
        {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
      </button>
    </div>
  );
}

/** Six boxes for the authenticator code: typing moves along, Backspace moves back, a pasted code fills them all. */
function CodeBoxes({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  function put(i: number, typed: string) {
    const clean = typed.replace(/\D/g, "");
    if (!clean) return;
    const next = (value.slice(0, i) + clean).slice(0, 6);
    onChange(next);
    refs.current[Math.min(next.length, 5)]?.focus();
  }

  return (
    <div className="mt-2 flex gap-2.5" role="group" aria-label="Verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1}`}
          maxLength={6}
          onChange={(e) => put(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !d && i > 0) {
              onChange(value.slice(0, i - 1));
              refs.current[i - 1]?.focus();
              e.preventDefault();
            } else if (e.key === "Backspace") {
              onChange(value.slice(0, i));
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            put(0, e.clipboardData.getData("text"));
          }}
          className="size-[50px] rounded-lg border border-[#d0d5dd] bg-white text-center text-xl outline-none focus:border-[#526d80]/60"
        />
      ))}
    </div>
  );
}

/**
 * Sign-in: pick your role from the list (or type a username under "Someone else"), then your password. A first
 * sign-in with a one-time password goes on to "Choose your own password". Asks for a two-step code only when the
 * API sends a challenge.
 */
export function LoginScreen() {
  const { login, verify, notice } = useAdminAuth();
  const [role, setRole] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [keep, setKeep] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null);
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The role picked last time on this computer is picked again.
  useEffect(() => {
    try {
      const last = localStorage.getItem(LAST_ROLE);
      if (last) setRole(last);
    } catch {}
  }, []);

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!role) return setError("Choose your role first.");
    setBusy(true);
    setError(null);
    try {
      const c = await login(role === OTHER ? username : role, password, keep);
      try {
        localStorage.setItem(LAST_ROLE, role);
      } catch {}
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
      await verify({
        challengeToken: challenge.challengeToken,
        ...(useBackup ? { backupCode: code.trim() } : { code }),
      });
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

  const startOver = () => (setChallenge(null), setCode(""), setUseBackup(false), setError(null));

  if (forgot) return <ForgotPassword onBack={() => setForgot(false)} />;

  if (challenge) {
    return (
      <Shell panel="twoStep" error={error} onSubmit={submitCode}>
        <Heading
          title="Enter your code"
          sub={useBackup ? "Enter one of your backup codes. Each one works once." : "Open your authenticator app and enter the 6-digit code for SPA Ajibade Admin."}
        />
        <div className="mt-6">
          {useBackup ? (
            <>
              <label className={label} htmlFor="admin-code">
                Backup code
              </label>
              <input id="admin-code" autoComplete="one-time-code" required autoFocus value={code} onChange={(e) => setCode(e.target.value)} className={input} />
            </>
          ) : (
            <>
              <p className={label}>Verification code</p>
              <CodeBoxes value={code} onChange={setCode} />
            </>
          )}
        </div>
        <SubmitButton busy={busy}>Verify and continue</SubmitButton>
        <div className="mt-4 flex justify-between">
          <button type="button" className={linkClass} onClick={() => (setUseBackup(!useBackup), setCode(""))}>
            {useBackup ? "Use the authenticator code" : "Use a backup code"}
          </button>
          <button type="button" className={linkClass} onClick={startOver}>
            Sign in as someone else
          </button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell panel="signIn" error={error} onSubmit={submitPassword}>
      <Heading title="Welcome back" sub="Choose your role and enter your password." />
      {notice && (
        <p role="status" className="mt-5 rounded-lg bg-[#e4f4ea] px-3 py-2 text-sm text-ink">
          {notice}
        </p>
      )}

      <label className={cn(label, "mt-8")} htmlFor="admin-role">
        Your role
      </label>
      <select id="admin-role" required value={role} onChange={(e) => (setRole(e.target.value), setError(null))} className={cn(input, !role && "text-[#98a2b3]")}>
        <option value="" disabled>
          Choose your role
        </option>
        {SIGN_IN_ROLES.map((r) => (
          <option key={r.username} value={r.username} className="text-ink">
            {r.label}
          </option>
        ))}
        <option value={OTHER} className="text-ink">
          Someone else (sign in with a username)
        </option>
      </select>

      {role === OTHER && (
        <>
          <label className={cn(label, "mt-5")} htmlFor="admin-id">
            Username
          </label>
          <input id="admin-id" autoComplete="username" required autoFocus placeholder="The username the IT manager gave you" value={username} onChange={(e) => setUsername(e.target.value)} className={input} />
        </>
      )}

      <div className="mt-5 flex items-center justify-between">
        <label className={label} htmlFor="admin-password">
          Password
        </label>
        <button type="button" onClick={() => setForgot(true)} className={linkClass}>
          Forgot password?
        </button>
      </div>
      <PasswordInput id="admin-password" value={password} onChange={setPassword} autoComplete="current-password" placeholder="Enter your password" />
      <p className="mt-1.5 text-xs text-stone">First time? Use the one-time password from the IT manager.</p>

      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-4 accent-[#526d80]" />
        Keep me signed in for 30 days
      </label>
      <SubmitButton busy={busy}>Sign in</SubmitButton>
    </Shell>
  );
}

/** "Forgot password?": staff get a new one-time password from IT; the IT manager can have a reset link emailed. */
function ForgotPassword({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await forgotPassword(email.trim().toLowerCase());
      setSent(true);
    } catch (err) {
      setError(errorFor(err, "password"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell panel="recovery" error={error} onSubmit={send}>
      <button type="button" onClick={onBack} className="flex items-center gap-1 text-sm text-stone hover:text-ink">
        <ChevronLeft className="size-4" aria-hidden /> Back to sign in
      </button>
      <div className="mt-6">
        <Heading title="Forgot your password?" sub="Ask the IT manager for a new one-time password. Sign in with it and you'll choose a new password straight away." />
      </div>

      <div className="mt-8 border-t border-[#e4e7ec] pt-6">
        <p className="text-sm font-semibold">Are you the IT manager?</p>
        {sent ? (
          <p className="mt-1 text-[15px] leading-6 text-stone">If that email is on an account, a reset link is on its way. It works for 30 minutes.</p>
        ) : (
          <>
            <p className="mt-1 text-[15px] leading-6 text-stone">Enter your firm email and we&apos;ll send a link to choose a new password. It works for 30 minutes.</p>
            <label className={cn(label, "mt-5")} htmlFor="admin-forgot-email">
              Email
            </label>
            <input id="admin-forgot-email" type="email" autoComplete="email" required placeholder="name@spaajibade.com" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
            <SubmitButton busy={busy}>Send reset link</SubmitButton>
          </>
        )}
      </div>
    </Shell>
  );
}

/**
 * Shown straight after signing in with a one-time password, before the admin opens: they choose their own.
 * The first IT manager sign-in uses the preset password the same way.
 */
export function FirstPasswordScreen() {
  const { user, logout, passwordChanged, takeSignInPassword } = useAdminAuth();
  const [remembered] = useState(() => takeSignInPassword());
  const [current, setCurrent] = useState(remembered ?? "");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(next, confirm, current) ?? (next !== confirm ? "The two passwords don't match." : null);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      await changePassword(current, next);
      passwordChanged();
    } catch (err) {
      setError(err instanceof AdminApiError && (err.status === 400 || err.status === 401) ? "The one-time password isn't right. Check it with the IT manager." : errorFor(err, "password"));
      setBusy(false);
    }
  }

  return (
    <Shell panel="firstPassword" error={error} onSubmit={save}>
      <Heading
        title="Choose your own password"
        sub={`Welcome${user?.name ? `, ${user.name}` : ""}. You signed in with a one-time password, so pick a new one that only you know. You'll then sign in with it.`}
      />
      {!remembered && (
        <>
          <label className={cn(label, "mt-8")} htmlFor="admin-current">
            One-time password
          </label>
          <PasswordInput id="admin-current" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
        </>
      )}
      <label className={cn(label, remembered ? "mt-8" : "mt-5")} htmlFor="admin-new">
        New password
      </label>
      <PasswordInput id="admin-new" value={next} onChange={setNext} autoComplete="new-password" autoFocus={!!remembered} placeholder={PASSWORD_RULE.replace(".", "")} />
      <p className="mt-1.5 text-xs text-stone">{PASSWORD_RULE}</p>
      <label className={cn(label, "mt-5")} htmlFor="admin-confirm">
        Confirm new password
      </label>
      <PasswordInput id="admin-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" />
      <SubmitButton busy={busy}>Save password</SubmitButton>
      <button type="button" onClick={() => void logout()} className="mt-4 w-full text-center text-sm text-stone hover:text-ink">
        Sign out instead
      </button>
    </Shell>
  );
}

/** Where the emailed reset link lands (?token=): checks the link still works, then takes a new password. */
export function ResetPasswordScreen() {
  const { passwordChanged } = useAdminAuth();
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [account, setAccount] = useState<{ name: string; email: string | null } | null>(null);
  const [expired, setExpired] = useState(!token);
  const [attempt, setAttempt] = useState(0);
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let current = true;
    setError(null);
    checkAuthLink(token).then(
      (found) => {
        if (current) setAccount(found);
      },
      (err) => {
        if (!current) return;
        if (isDeadLink(err)) setExpired(true);
        else setError(errorFor(err, "password"));
      },
    );
    return () => {
      current = false;
    };
  }, [token, attempt]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(next, confirm);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    try {
      await resetPassword(token, next);
      passwordChanged();
      router.replace("/admin/");
    } catch (err) {
      if (isDeadLink(err)) setExpired(true);
      else setError(err instanceof AdminApiError && err.status === 400 ? (err.details[0]?.message ?? err.message) : errorFor(err, "password"));
      setBusy(false);
    }
  }

  if (expired)
    return (
      <Shell panel="reset">
        <Heading
          title="This link no longer works"
          sub="Reset links work once, for 30 minutes. Go to sign in and choose “Forgot password?” for a new one, or ask the IT manager for a one-time password."
        />
        <Link href="/admin/" className="mt-6 flex h-11 w-full items-center justify-center rounded-lg bg-action text-[15px] font-medium text-white hover:bg-action-hover">
          Go to sign in
        </Link>
      </Shell>
    );

  if (!account)
    return (
      <Shell panel="reset" error={error}>
        <Heading title="Choose a new password" sub={error ? undefined : "Checking your link…"} />
        {error && (
          <button type="button" onClick={() => setAttempt(attempt + 1)} className={cn(linkClass, "mt-4")}>
            Try again
          </button>
        )}
      </Shell>
    );

  return (
    <Shell panel="reset" error={error} onSubmit={save}>
      <Heading title="Choose a new password" sub={`For ${account.email ?? account.name}. You'll then sign in with it.`} />
      <label className={cn(label, "mt-8")} htmlFor="admin-reset-new">
        New password
      </label>
      <PasswordInput id="admin-reset-new" value={next} onChange={setNext} autoComplete="new-password" autoFocus />
      <p className="mt-1.5 text-xs text-stone">{PASSWORD_RULE}</p>
      <label className={cn(label, "mt-5")} htmlFor="admin-reset-confirm">
        Confirm new password
      </label>
      <PasswordInput id="admin-reset-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" />
      <SubmitButton busy={busy}>Save password</SubmitButton>
    </Shell>
  );
}

/** The server names `token` when a reset link has expired or been used. */
const isDeadLink = (err: unknown) =>
  err instanceof AdminApiError && err.status === 400 && err.details.some((d) => d.path.includes("token"));
