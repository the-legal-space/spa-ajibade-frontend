"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { listOpenings, newOpening, saveNoOpenings, saveOpening, type Opening } from "@/lib/admin/posts";
import { LandingTabs } from "@/components/admin/page-lists";
import { Button, Chips, CountChip, Dialog, EmptyRow, Field, LoadState, PageHeader, SearchBox, Segmented, StatusPill, Table, ToggleRow, errorText, fmtDate, inputClass, textareaClass, useAsync, useToast } from "@/components/admin/ui";

type Filter = "all" | Opening["status"];

export function CareersView() {
  const { data, error, loading, reload } = useAsync(listOpenings, [], "openings");
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Opening | null>(null);
  const [none, setNone] = useState<string | null>(null);
  const [toast, show] = useToast();
  const list = data?.openings ?? [];
  const n = (s: Opening["status"]) => list.filter((o) => o.status === s).length;
  const rows = list.filter((o) => (filter === "all" || o.status === filter) && o.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader
        title="Careers"
        chip={<CountChip>{n("open")} open roles</CountChip>}
        meta="Published 2 days ago by Ada"
        actions={
          <Button variant="primary" onClick={() => setEditing(newOpening())}>
            <Plus className="size-4" aria-hidden /> New role
          </Button>
        }
      />
      <LandingTabs landingId="careers-landing" tabs={[{ value: "all", label: `Openings (${list.length})` }]} value={tab} onChange={setTab}>
        <SearchBox value={q} onChange={setQ} placeholder="Search roles" />
        <div className="mt-4">
          <Chips options={[{ value: "all" as Filter, label: "All" }, { value: "open", label: `Open (${n("open")})` }, { value: "closed", label: `Closed (${n("closed")})` }, { value: "draft", label: `Drafts (${n("draft")})` }]} value={filter} onChange={setFilter} />
        </div>
        <LoadState loading={loading} error={error} onRetry={reload} label="openings" />
        {data && (
          <>
            <div className="mt-4">
              <Table head={["Role", "Office", "Practice area", "Type", "Closes", "Status"]}>
                {rows.length ? (
                  rows.map((o) => (
                    <tr key={o.id} onClick={() => setEditing(structuredClone(o))} className="cursor-pointer border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]">
                      <td className="px-4 py-4 pl-5 font-medium">{o.title}</td>
                      <td className="px-4">{o.office}</td>
                      <td className="px-4">{o.area}</td>
                      <td className="px-4">{o.type}</td>
                      <td className="px-4">{fmtDate(o.closes)}</td>
                      <td className="px-4">
                        <StatusPill tone={o.status === "open" ? "dot" : "outline"}>{o.status === "open" ? "Open" : o.status === "closed" ? "Closed" : "Draft"}</StatusPill>
                      </td>
                      <td />
                    </tr>
                  ))
                ) : (
                  <EmptyRow colSpan={6}>No roles match.</EmptyRow>
                )}
              </Table>
            </div>
            <section className="mt-6">
              <h2 className="mb-2 text-sm font-semibold">When no roles are open</h2>
              <button type="button" onClick={() => setNone(data.noOpenings)} className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-left text-[15px] hover:border-black/25">
                {data.noOpenings}
              </button>
              <p className="mt-2 text-xs text-stone">Shown on Careers instead of the list when no role is open. A role closes itself at the end of its closing date; closed roles stay here so you can reopen or copy them.</p>
            </section>
          </>
        )}
      </LandingTabs>
      {editing && (
        <RoleDialog
          role={editing}
          onClose={() => setEditing(null)}
          onSaved={(o) => {
            setEditing(null);
            show(o.status === "open" ? `${o.title} is live on Careers.` : "Saved.");
            reload();
          }}
        />
      )}
      {none !== null && (
        <Dialog
          title="No-openings message"
          onClose={() => setNone(null)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setNone(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={async () => {
                  await saveNoOpenings(none);
                  setNone(null);
                  show("Message saved.");
                  reload();
                }}
              >
                Publish
              </Button>
            </>
          }
        >
          <textarea rows={4} value={none} onChange={(e) => setNone(e.target.value)} className={textareaClass} aria-label="Message" />
        </Dialog>
      )}
      {toast}
    </div>
  );
}

function RoleDialog({ role, onClose, onSaved }: { role: Opening; onClose: () => void; onSaved: (o: Opening) => void }) {
  const [o, setO] = useState(role);
  const [err, setErr] = useState<string | null>(null);
  const set = (p: Partial<Opening>) => setO({ ...o, ...p });
  const save = (status: Opening["status"]) =>
    saveOpening({ ...o, status })
      .then(onSaved)
      .catch((e) => setErr(errorText(e)));
  const closes = o.closes.slice(0, 10);
  return (
    <Dialog
      title={role.title ? role.title : "New role"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {o.status === "open" ? (
            <Button onClick={() => save("closed")}>Close role</Button>
          ) : (
            <Button disabled={!o.title.trim()} onClick={() => save("draft")}>
              Save draft
            </Button>
          )}
          <Button variant="primary" disabled={!o.title.trim()} onClick={() => save("open")}>
            {o.status === "open" ? "Publish changes" : o.status === "closed" ? "Reopen" : "Publish"}
          </Button>
        </>
      }
    >
      <Field label="Title">
        <input autoFocus value={o.title} onChange={(e) => set({ title: e.target.value })} placeholder="For example: Associate, Tax" className={inputClass} />
      </Field>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
        Office
        <Segmented options={(["Lagos", "Abuja", "Ibadan"] as const).map((v) => ({ value: v, label: v }))} value={o.office} onChange={(v) => set({ office: v })} />
      </div>
      <Field label="Practice area">
        <input value={o.area} onChange={(e) => set({ area: e.target.value })} className={inputClass} />
      </Field>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
        Type
        <Segmented options={(["Full time", "Part time", "One year", "Internship", "NYSC"] as const).map((v) => ({ value: v, label: v }))} value={o.type} onChange={(v) => set({ type: v })} />
      </div>
      <Field label="About the role">
        <textarea rows={3} value={o.about} onChange={(e) => set({ about: e.target.value })} placeholder="What they will do, who they will work with" className={textareaClass} />
      </Field>
      <Field label="What we're looking for">
        <textarea rows={3} value={o.need} onChange={(e) => set({ need: e.target.value })} placeholder="Qualifications and years' post-call" className={textareaClass} />
      </Field>
      <Field label="Closing date">
        <input type="date" value={closes} onChange={(e) => set({ closes: new Date(`${e.target.value}T23:59:00`).toISOString() })} className={inputClass} />
      </Field>
      <div className="mt-3 rounded-xl border border-black/10">
        <ToggleRow label="Close automatically at the end of the date" hint="At 23:59 WAT the role comes off the Careers page and moves to Closed." checked={o.autoClose} onChange={(v) => set({ autoClose: v })} />
      </div>
      <Field label="How to apply">
        <input value={o.apply} onChange={(e) => set({ apply: e.target.value })} className={inputClass} />
      </Field>
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}
