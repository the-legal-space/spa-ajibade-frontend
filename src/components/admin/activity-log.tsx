"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Bot, Download, Lock } from "lucide-react";
import { dashboardHref } from "@/lib/admin/links";
import {
  PERMISSIONS,
  listActivity,
  listRoles,
  listUsers,
  listWholeActivity,
  roleLabel,
  type Activity,
  type ActivityChange,
  type Role,
} from "@/lib/admin/team";
import { Pager } from "@/components/admin/pager";
import {
  Button,
  Chips,
  CountChip,
  LoadState,
  PageHeader,
  downloadBlob,
  errorText,
  fmtTime,
  inputClass,
  lagosDay,
  useAsync,
  useToast,
} from "@/components/admin/ui";
import { cn } from "@/lib/utils";

const dayName = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const stamp = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" });

/** The kinds of record the log can be narrowed to, by the server's name for them. */
const KINDS = [
  ["Page", "Website pages"],
  ["Insight", "Insights & News"],
  ["Settings", "Site settings"],
  ["User", "Users"],
  ["Role", "Roles"],
];

function dayLabel(day: string, at: string) {
  const today = lagosDay(new Date());
  const yesterday = lagosDay(new Date(Date.now() - 86_400_000));
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return dayName.format(new Date(at));
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Null is the site itself, such as a scheduled publish, or someone whose account is gone. */
const whoOf = (entry: Activity) => entry.actor?.name ?? "Automatic";

/** "heroSlides" as "hero slides". */
const fieldName = (field: string) =>
  field
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_.]/g, " ")
    .toLowerCase();

/** A value from the log, in words. Role and permission keys read as their names. */
function valueText(value: unknown, roles: Role[]): string {
  if (value === null || value === undefined || value === "") return "nothing";
  if (value === true) return "on";
  if (value === false) return "off";
  if (Array.isArray(value)) return value.map((v) => valueText(v, roles)).join(", ") || "nothing";
  if (typeof value === "object") return JSON.stringify(value);
  const text = String(value);
  const role = roles.find((r) => r.key === text);
  return role ? roleLabel(role) : (PERMISSIONS.find((p) => p.key === text)?.label ?? text);
}

/** Passwords and secrets come with no values: only that they changed. */
function changeText({ field, before, after }: ActivityChange, roles: Role[]) {
  if (before === null && after === null) return `${fieldName(field)}: changed`;
  return `${fieldName(field)}: ${valueText(before, roles)} → ${valueText(after, roles)}`;
}

function detailLines(entry: Activity, roles: Role[]) {
  const lines = (entry.changes ?? []).map((change) => changeText(change, roles));
  if (entry.changedFields?.length) {
    lines.push(`Changed: ${entry.changedFields.map(fieldName).join(", ")}`);
  }
  if (entry.version) lines.push(`Version ${entry.version}, in its History`);
  return lines;
}

/** Where the changed page or post opens, if it's still there. */
function editorOf(entry: Activity) {
  if (entry.action.endsWith(".delete")) return null;
  if (entry.entity === "Page" && entry.key) return dashboardHref(`/pages/${entry.key}`);
  if (entry.entity === "Insight" && entry.entityId) return dashboardHref(`/insights/${entry.entityId}`);
  return null;
}

/** Admin › Activity log: who did what in the admin, and when, so every change has a name on it. */
export function ActivityLog() {
  const [actor, setActor] = useState("");
  const [entity, setEntity] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);
  const [toast, showToast] = useToast();
  const users = useAsync(listUsers, [], "users").data ?? [];
  const roles = useAsync(listRoles, []).data ?? [];
  const { data, error, loading, reload } = useAsync(
    () => listActivity({ actor, entity, from, to, page }),
    [actor, entity, from, to, page],
  );
  const filtered = !!(actor || entity || from || to);

  const days = useMemo(() => {
    const groups: { day: string; entries: Activity[] }[] = [];
    for (const entry of data?.entries ?? []) {
      const day = lagosDay(entry.at);
      const last = groups.at(-1);
      if (last?.day === day) last.entries.push(entry);
      else groups.push({ day, entries: [entry] });
    }
    return groups;
  }, [data]);

  function change(setFilter: (value: string) => void, value: string) {
    setFilter(value);
    setPage(1);
  }

  async function download() {
    setDownloading(true);
    try {
      const entries = await listWholeActivity({ actor, entity, from, to });
      // A leading apostrophe stops a spreadsheet running text that starts like a formula.
      const cell = (v: string) => `"${v.replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
      const rows = [
        ["When", "Who", "What", "Details"],
        ...entries.map((e) => [stamp.format(new Date(e.at)), whoOf(e), e.summary, detailLines(e, roles).join("; ")]),
      ];
      const csv = rows.map((row) => row.map(cell).join(",")).join("\n");
      downloadBlob(new Blob([csv], { type: "text/csv" }), `admin-activity-${lagosDay(new Date())}.csv`);
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Activity log"
        chip={data && <CountChip>{data.total.toLocaleString("en-GB")} actions</CountChip>}
        meta="Everything people do in the admin, with their name and the time"
        actions={
          <Button disabled={!data?.total || downloading} onClick={download}>
            <Download className="size-4" aria-hidden /> {downloading ? "Getting it ready…" : "Download"}
          </Button>
        }
      />

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-cobalt-100 bg-cobalt-25 px-4 py-3 text-sm text-[#344054]">
        <Lock className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden />
        The server writes each entry when the change is made, under the name of the person signed in. Nobody can edit or delete entries from the admin, the IT manager included.
      </p>

      <div className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">
            <span className="mb-1 block text-stone">What changed</span>
            <select value={entity} onChange={(e) => change(setEntity, e.target.value)} className={inputClass}>
              <option value="">Everything</option>
              {KINDS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-stone">From</span>
            <input type="date" value={from} max={to || undefined} onChange={(e) => change(setFrom, e.target.value)} className={inputClass} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-stone">To</span>
            <input type="date" value={to} min={from || undefined} onChange={(e) => change(setTo, e.target.value)} className={inputClass} />
          </label>
        </div>
        <Chips
          value={actor}
          onChange={(value) => change(setActor, value)}
          options={[{ value: "", label: "Everyone" }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
        />
      </div>

      <LoadState loading={loading && !data} error={error} onRetry={reload} label="the activity log" />

      {data && !error && (
        <div className={cn(loading && "opacity-60")}>
          {days.map(({ day, entries }) => (
            <section key={day} className="mt-4">
              <h2 className="mb-2 text-sm font-semibold">{dayLabel(day, entries[0]!.at)}</h2>
              <ol className="divide-y divide-[#f0f2f5] rounded-2xl border border-[#eceef2] bg-white">
                {entries.map((entry) => (
                  <LogRow key={entry.id} entry={entry} roles={roles} />
                ))}
              </ol>
            </section>
          ))}
          {!data.entries.length && (
            <p className="mt-6 text-center text-sm text-stone">{filtered ? "Nothing matches." : "Nothing has been done yet."}</p>
          )}
          <Pager page={page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {toast}
    </div>
  );
}

function LogRow({ entry, roles }: { entry: Activity; roles: Role[] }) {
  const href = editorOf(entry);
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cobalt-50 text-xs font-semibold text-cobalt" aria-hidden>
        {entry.actor ? initialsOf(entry.actor.name) : <Bot className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        {href ? (
          <Link href={href} className="block text-[15px] leading-6 hover:underline">
            {entry.summary}
          </Link>
        ) : (
          <span className="block text-[15px] leading-6">{entry.summary}</span>
        )}
        <span className="block text-xs text-stone">{whoOf(entry)}</span>
        {detailLines(entry, roles).map((line) => (
          <span key={line} className="mt-1 line-clamp-3 break-words text-xs text-[#344054]">
            {line}
          </span>
        ))}
      </span>
      <span className="shrink-0 pt-0.5 text-sm text-stone">{fmtTime(entry.at)}</span>
    </li>
  );
}
