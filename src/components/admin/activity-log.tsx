"use client";

import { useMemo, useState } from "react";
import { Download, Lock } from "lucide-react";
import { listAllActivity, listRoles, listUsers, type LogEntry } from "@/lib/admin/team";
import { Button, Chips, CountChip, LoadState, PageHeader, SearchBox, downloadBlob, fmtTime, lagosDay, useAsync } from "@/components/admin/ui";

const loadLog = async () => {
  const [users, roles] = await Promise.all([listUsers(), listRoles()]);
  return { users, entries: await listAllActivity(users, roles) };
};

const dayName = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const stamp = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short" });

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

/** Admin › Activity log: who did what in the admin, and when, so every change has a name on it. */
export function ActivityLog() {
  const { data, error, loading, reload } = useAsync(loadLog, [], "activity");
  const [who, setWho] = useState("all");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.entries ?? []).filter((e) => (who === "all" || e.userId === who) && (!q || e.text.toLowerCase().includes(q) || e.who.toLowerCase().includes(q)));
  }, [data, who, query]);

  const days = useMemo(() => {
    const groups: { day: string; entries: LogEntry[] }[] = [];
    for (const e of shown) {
      const day = lagosDay(e.at);
      const last = groups.at(-1);
      if (last?.day === day) last.entries.push(e);
      else groups.push({ day, entries: [e] });
    }
    return groups;
  }, [shown]);

  function download() {
    const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [["When", "Who", "Role", "What"], ...shown.map((e) => [stamp.format(new Date(e.at)), e.who, e.role, e.text])];
    downloadBlob(new Blob([rows.map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }), `admin-activity-${lagosDay(new Date())}.csv`);
  }

  return (
    <div>
      <PageHeader
        title="Activity log"
        chip={data && <CountChip>{data.entries.length} actions</CountChip>}
        meta="Everything people do in the admin, with their name and the time"
        actions={
          <Button disabled={!shown.length} onClick={download}>
            <Download className="size-4" aria-hidden /> Download
          </Button>
        }
      />

      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-cobalt-100 bg-cobalt-25 px-4 py-3 text-sm text-[#344054]">
        <Lock className="mt-0.5 size-4 shrink-0 text-cobalt" aria-hidden />
        The server writes each entry when the change is made, under the name of the person signed in. Nobody can edit or delete entries from the admin, the IT manager included.
      </p>

      <LoadState loading={loading} error={error} onRetry={reload} label="the activity log" />

      {data && (
        <>
          <div className="mt-4 space-y-3">
            <SearchBox value={query} onChange={setQuery} placeholder="Search, for example “published” or a page name" />
            <Chips
              value={who}
              onChange={setWho}
              options={[{ value: "all", label: "Everyone" }, ...data.users.map((u) => ({ value: u.id, label: u.name }))]}
            />
          </div>

          {days.map(({ day, entries }) => (
            <section key={day} className="mt-4">
              <h2 className="mb-2 text-sm font-semibold">{dayLabel(day, entries[0]!.at)}</h2>
              <ol className="divide-y divide-[#f0f2f5] rounded-2xl border border-[#eceef2] bg-white">
                {entries.map((e) => (
                  <li key={`${e.userId}-${e.id}`} className="flex items-start gap-3 px-4 py-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cobalt-50 text-xs font-semibold text-cobalt" aria-hidden>
                      {initialsOf(e.who)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] leading-6">{e.text}</span>
                      <span className="block text-xs text-stone">
                        {e.who}
                        {e.role && ` · ${e.role}`}
                      </span>
                    </span>
                    <span className="shrink-0 pt-0.5 text-sm text-stone">{fmtTime(e.at)}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {!shown.length && <p className="mt-6 text-center text-sm text-stone">{data.entries.length ? "Nothing matches." : "Nothing has been done yet."}</p>}
        </>
      )}
    </div>
  );
}
