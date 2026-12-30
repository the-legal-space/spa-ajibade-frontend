"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { findNav } from "@/components/admin/nav";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Loader2, Plug, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NotConnectedError } from "@/lib/admin/data";
import { AdminApiError } from "@/lib/admin/api";
import { getScreenData, hasScreenData, setScreenData } from "@/lib/admin/screen-data";

/**
 * Loads data for a screen and keeps loading / error / reload state together.
 * With a `key`, the screen opens straight away with the data saved under it (from the background preload or
 * the last visit), and the fresh copy replaces it quietly when it arrives.
 */
export function useAsync<T>(load: () => Promise<T>, deps: React.DependencyList, key?: string) {
  const [data, setData] = useState<T | null>(() => (key && hasScreenData(key) ? getScreenData<T>(key) : null));
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(() => !(key && hasScreenData(key)));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  // Only the newest request may fill the screen: a slow answer to an earlier search is dropped.
  const latest = useRef(0);
  const reload = useCallback(async () => {
    // Saved data is already on screen, so refresh without bringing the spinner back.
    const quiet = key !== undefined && hasScreenData(key);
    const request = ++latest.current;
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const value = await run();
      if (key) setScreenData(key, value);
      if (request === latest.current) setData(value);
    } catch (e) {
      if (request === latest.current) setError(e);
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [run, key]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { data, setData, error, loading, reload };
}

const TECHNICAL = /unrecognized key|invalid_type|invalid_union|expected .+ received|ZodError|Cannot read prop|undefined is not|null is not/i;

export function errorText(err: unknown) {
  if (err instanceof NotConnectedError) return err.message;
  if (err instanceof AdminApiError && err.status === 403) return "Your role can't open this.";
  if (err instanceof AdminApiError && err.status === 429)
    return "Too many requests in a short time. Wait a minute, then try again.";
  if (err instanceof AdminApiError && err.status >= 500)
    return "The server had a problem, so nothing was saved. Try again in a minute.";
  if (err instanceof AdminApiError) {
    // "Check the form" isn't enough to fix it: say which part and why.
    const [first] = err.details;
    const text = first?.message || err.message;
    // Messages meant for developers ("unrecognized key (systemPages)") help nobody here.
    if (TECHNICAL.test(text)) return "The server didn't accept this, so nothing was saved. Tell the developers what you were changing.";
    if (first?.message) return first.path ? `${first.message} (${first.path})` : first.message;
    return err.message;
  }
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong. Try again.";
}

/** Loading spinner, or the error with a retry; renders nothing once data is in. */
export function LoadState({ loading, error, onRetry, label }: { loading: boolean; error: unknown; onRetry: () => void; label: string }) {
  if (error instanceof NotConnectedError) {
    return (
      <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#eceef2] bg-white p-5 text-sm">
        <Plug className="mt-0.5 size-4 shrink-0 text-stone" aria-hidden />
        <div>
          <p className="font-medium">{error.message}</p>
          <p className="mt-1 text-stone">This screen is ready and will show live data once it&apos;s wired to the admin API.</p>
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="mt-6 rounded-2xl border border-[#eceef2] bg-white p-5 text-sm" role="alert">
        <p className="text-danger">{errorText(error)}</p>
        <button type="button" onClick={onRetry} className="mt-2 underline hover:opacity-70">
          Try again
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <p className="mt-6 flex items-center gap-2 text-sm text-stone" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading {label}…
      </p>
    );
  }
  return null;
}

/**
 * The white title card at the top of every admin screen: the screen's sidebar icon, its name, a count or note,
 * and its main buttons. Matches the page editor's header so every screen reads the same.
 */
export function PageHeader({
  title,
  chip,
  meta,
  actions,
  icon,
}: {
  title: string;
  chip?: React.ReactNode;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
  /** Defaults to the sidebar icon of the screen this header is on. */
  icon?: LucideIcon;
}) {
  const pathname = usePathname() ?? "";
  const Icon = icon ?? findNav(pathname)?.item.icon;
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl border border-[#eceef2] bg-white p-5">
      {Icon && (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
          <Icon className="size-[22px]" strokeWidth={1.7} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1 basis-[240px]">
        <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.015em]">{title}</h1>
        {(chip || meta) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13.5px] text-[#667085]">
            {chip}
            {meta && <span>{meta}</span>}
          </div>
        )}
      </div>
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function CountChip({ children, tone = "grey" }: { children: React.ReactNode; tone?: "grey" | "blue" }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", tone === "blue" ? "bg-cobalt-50 text-cobalt" : "bg-[#f2f4f7] text-[#344054]")}>
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-medium transition-colors disabled:opacity-50",
        variant === "primary" && "bg-action text-white hover:bg-action-hover",
        variant === "secondary" && "border border-[#e4e7ec] bg-white text-ink hover:border-[#c9d0da] hover:bg-[#f9fafb]",
        // A ghost button given its own colour (a quiet red Delete) keeps it: cn() doesn't drop the grey otherwise.
        variant === "ghost" && !/\btext-danger\b/.test(className ?? "") && "text-stone hover:text-ink",
        variant === "danger" && "bg-danger text-white",
        className,
      )}
    />
  );
}

/** The grey pill switch ("Calendar | List", "Library | Broken and unused"). */
export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-[#eceef2] bg-[#f2f4f7] p-1" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-lg px-3.5 text-sm transition-colors", value === o.value ? "bg-white font-medium text-cobalt shadow-[0_1px_2px_rgba(16,24,40,0.08)]" : "text-[#667085] hover:text-ink")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Round filter chips ("All", "New (3)", "Confirmed"…). */
export function Chips<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 rounded-full border px-3.5 text-sm transition-colors",
            value === o.value ? "border-cobalt-100 bg-cobalt-50 font-medium text-cobalt" : "border-[#e4e7ec] bg-white text-[#475467] hover:border-[#c9d0da] hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#98a2b3]" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-xl border border-[#e4e7ec] bg-white pl-10 pr-3 text-[15px] outline-none transition-shadow placeholder:text-[#98a2b3] focus:border-cobalt/50 focus:ring-4 focus:ring-cobalt/10"
      />
    </label>
  );
}

export type Tone = "new" | "dot" | "green" | "red" | "outline" | "amber";

export function StatusPill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs",
        tone === "new" && "bg-cobalt-50 text-cobalt",
        tone === "dot" && "bg-[#ecfdf3] font-medium text-[#067647]",
        tone === "green" && "bg-[#e4f4ea] text-success",
        tone === "red" && "bg-danger/10 text-danger",
        tone === "amber" && "bg-[#fdf1dc] text-[#8a5a00]",
        tone === "outline" && "border border-[#c9d0da] text-stone",
      )}
    >
      {tone === "dot" && <span className="size-1.5 rounded-full bg-[#12b76a]" aria-hidden />}
      {children}
    </span>
  );
}

/** A white table card with the design's light rules; rows link to a detail page. */
export function Table({ head, children, footer }: { head: string[]; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#eceef2] bg-white">
      <table className="w-full min-w-[560px] text-left text-[15px]">
        <thead className="border-b border-[#eceef2] bg-[#f9fafb] text-[12px] uppercase tracking-[0.06em] text-[#667085]">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-medium first:pl-5">
                {h}
              </th>
            ))}
            <th className="w-10" />
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {footer}
    </div>
  );
}

/** The round arrow at the end of a list row. It darkens when the row or the arrow is hovered. */
export const ROW_ARROW =
  "flex size-8 items-center justify-center rounded-full text-[#98a2b3] transition-colors group-hover:bg-cobalt-50 group-hover:text-cobalt hover:bg-[#e0ebff]";

export function RowLink({ href, cells }: { href: string; cells: React.ReactNode[] }) {
  return (
    <tr className="group border-b border-[#f0f2f5] transition-colors last:border-0 hover:bg-cobalt-25">
      {cells.map((c, i) => (
        <td key={i} className="px-4 py-4 align-middle first:pl-5">
          {i === 0 ? (
            <Link href={href} className="block font-medium group-hover:text-cobalt">
              {c}
            </Link>
          ) : (
            c
          )}
        </td>
      ))}
      <td className="pr-3">
        <Link href={href} aria-hidden tabIndex={-1} className={ROW_ARROW}>
          <ChevronRight className="size-4" />
        </Link>
      </td>
    </tr>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan + 1} className="px-5 py-8 text-sm text-stone">
        {children}
      </td>
    </tr>
  );
}


/** A labelled white card of key/value rows (the design's detail panels). */
export function InfoCard({ title, rows, children }: { title: string; rows?: [string, React.ReactNode][]; children?: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold">{title}</h2>
      <div className="divide-y divide-black/[0.06] rounded-2xl border border-[#eceef2] bg-white">
        {rows?.map(([k, v]) => (
          <div key={k} className="flex items-start justify-between gap-4 px-4 py-3 text-[15px]">
            <span className="shrink-0 text-ink-700">{k}</span>
            <span className="min-w-0 text-right text-stone [overflow-wrap:anywhere]">{v}</span>
          </div>
        ))}
        {children}
      </div>
    </section>
  );
}

export function Dialog({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={cn("max-h-[90dvh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-xl", wide ? "max-w-[560px]" : "max-w-[440px]")}
      >
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 p-1 text-stone rounded-md hover:bg-[#eaecf0] hover:text-ink">
            <X className="size-5" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
        {footer && <div className="mt-6 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="mt-4 block first:mt-0">
      <span className="block text-sm font-medium">{label}</span>
      <span className="mt-1.5 block">{children}</span>
      {hint && <span className="mt-1 block text-xs text-stone">{hint}</span>}
    </label>
  );
}

export const inputClass = "h-11 w-full rounded-lg border border-[#d0d5dd] bg-white px-3 text-[15px] outline-none focus:border-cobalt/50";

/** A short message at the bottom of the screen ("Message forwarded."). */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4000);
    return () => clearTimeout(t);
  }, [message]);
  const node = message ? (
    <div role="status" className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
      {message}
    </div>
  ) : null;
  return [node, setMessage] as const;
}

/** Saves a file the admin made or the API sent. */
export function downloadBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

// Every date and time shows in Lagos time, whatever the computer is set to.
const timeZone = "Africa/Lagos";
const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", year: "numeric" });
const dayTimeFmt = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit" });

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtDayTime = (iso: string) => dayTimeFmt.format(new Date(iso));
export const fmtTime = (iso: string) => timeFmt.format(new Date(iso));

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
/** The Lagos day of a moment, as yyyy-mm-dd. */
export const lagosDay = (at: string | Date) => dayFmt.format(new Date(at));

/** "Today, 09:12", "Yesterday", or a date: how the inbox shows when something arrived. */
export function fmtReceived(iso: string) {
  const yesterday = new Date(Date.now() - 86_400_000);
  if (lagosDay(iso) === lagosDay(new Date())) return `Today, ${fmtTime(iso)}`;
  if (lagosDay(iso) === lagosDay(yesterday)) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
}

/** "Today", "Yesterday", "3 days ago", "Last week", "2 weeks ago". */
export function fmtAgo(iso: string | null) {
  if (!iso) return "Never";
  const time = new Date(iso).getTime();
  // No real date (missing, or the 1970 stand-in for one): say nothing rather than "2973 weeks ago".
  if (!(time > 0)) return "—";
  // Whole days on the Lagos calendar, so 11pm last night is "Yesterday" this morning.
  const today = new Date(lagosDay(new Date())).getTime();
  const days = Math.round(
    (today - new Date(lagosDay(iso)).getTime()) / 86_400_000,
  );
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "Last week";
  return `${Math.floor(days / 7)} weeks ago`;
}

export function fmtBytes(n: number) {
  if (n <= 0) return "size not known";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(n / 1000))} KB`;
}

/** An on/off switch with its label, as a row inside a card. */
export function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3 text-[15px] hover:bg-[#f5f7fa]">
      <span>
        {label}
        {hint && <span className="block text-xs text-stone">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-full bg-black/15 transition-colors peer-checked:bg-cobalt peer-focus-visible:ring-2 peer-focus-visible:ring-ink after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
    </label>
  );
}

/** A checkbox with its label, as a row inside a card. */
export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-[15px] hover:bg-[#f5f7fa]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-cobalt" />
      {label}
    </label>
  );
}

/** A white card of rows, with an optional heading and note underneath. */
export function Card({ title, note, children, className }: { title?: string; note?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      {title && <h2 className="mb-2 text-sm font-semibold">{title}</h2>}
      <div className="divide-y divide-[#f0f2f5] rounded-2xl border border-[#eceef2] bg-white">{children}</div>
      {note && <p className="mt-2 text-xs text-stone">{note}</p>}
    </section>
  );
}

/** "Publish the change?" confirm, listing what will change. */
export function ConfirmPublish({
  title,
  text,
  changes,
  busy,
  action = "Publish",
  onClose,
  onConfirm,
}: {
  title: string;
  text: string;
  changes: [string, string][];
  busy?: boolean;
  action?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy} onClick={onConfirm}>
            {action}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">{text}</p>
      {changes.length > 0 && (
        <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
          {changes.map(([k, v], i) => (
            <div key={i} className="px-4 py-2.5 text-sm">
              <span className="block font-medium">{k}</span>
              <span className="text-stone">{v}</span>
            </div>
          ))}
        </div>
      )}
    </Dialog>
  );
}

export const textareaClass = "w-full rounded-lg border border-[#d0d5dd] bg-white p-3 text-[15px] leading-6 outline-none focus:border-cobalt/50";
