"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createPage, listOtherPages, listPages, slugify, type PageKind, type PersonGroup, type SitePage } from "@/lib/admin/pages";
import { LAWYERS } from "@/lib/admin/data";
import { PageEditor } from "@/components/admin/page-editor";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  fmtAgo,
  inputClass,
  textareaClass,
  useAsync,
} from "@/components/admin/ui";

const EDIT_BASE: Record<PageKind, string> = { "practice-area": "/admin/practice-areas/edit/", person: "/admin/people/edit/", legal: "/admin/legal/edit/", page: "/admin/pages/edit/" };
/** The editor for a page, under its own sidebar section so the sidebar and breadcrumb stay right. */
export const editHref = (p: Pick<SitePage, "id" | "kind">) => `${EDIT_BASE[p.kind]}?id=${encodeURIComponent(p.id)}`;
const statusPill = (p: SitePage) => <StatusPill tone={p.status === "live" ? "dot" : p.status === "scheduled" ? "amber" : "outline"}>{p.status === "live" ? "Live" : p.status === "scheduled" ? "Scheduled" : "Draft"}</StatusPill>;

/** "Landing page | All …" switch used by Practice Areas, Our People, Insights and Careers. */
export function LandingTabs<T extends string>({ landingId, tabs, value, onChange, children }: { landingId: string; tabs: { value: T; label: string }[]; value: T | "landing"; onChange: (v: T | "landing") => void; children: React.ReactNode }) {
  return (
    <>
      <div className="mt-6">
        <Segmented options={[{ value: "landing" as T | "landing", label: "Landing page" }, ...tabs]} value={value} onChange={onChange} />
      </div>
      <div className="mt-5">{value === "landing" ? <PageEditor id={landingId} /> : children}</div>
    </>
  );
}

/* Practice Areas */

export function PracticeAreasView() {
  const { data, error, loading, reload } = useAsync(() => listPages("practice-area"), [], "pages:practice-area");
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const rows = (data ?? []).filter((p) => p.title.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader
        title="Practice Areas"
        chip={<CountChip>{data?.length ?? "…"} areas</CountChip>}
        meta="Each area has its own page · Published 2 days ago by Ada"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add practice area
          </Button>
        }
      />
      <LandingTabs landingId="practice-landing" tabs={[{ value: "all", label: `All practice areas (${data?.length ?? 0})` }]} value={tab} onChange={setTab}>
        <SearchBox value={q} onChange={setQ} placeholder="Search practice areas" />
        <LoadState loading={loading} error={error} onRetry={reload} label="practice areas" />
        {data && (
          <div className="mt-4">
            <Table head={["Practice area", "Key contacts", "Tagged posts", "Status"]} footer={<p className="border-t border-black/10 px-5 py-3 text-xs text-stone">Click an area to edit its page. New areas start from the same template, so every area page has the same 8 sections.</p>}>
              {rows.length ? rows.map((p) => <RowLink key={p.id} href={editHref(p)} cells={[p.title, p.sections.find((s) => s.title === "Key contacts")?.summary || "—", p.sections.find((s) => s.title === "Related insights")?.summary ?? "—", statusPill(p)]} />) : <EmptyRow colSpan={4}>No practice area matches “{q}”.</EmptyRow>}
            </Table>
          </div>
        )}
      </LandingTabs>
      {adding && <NewPracticeArea onClose={() => setAdding(false)} />}
    </div>
  );
}

function Steps({ step, of }: { step: number; of: number }) {
  return (
    <div className="mb-5 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${of}, 1fr)` }}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} className={i < step ? "h-1 rounded bg-ink" : "h-1 rounded bg-black/10"} />
      ))}
    </div>
  );
}

function NewPracticeArea({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [contacts, setContacts] = useState<string[]>([]);
  const [summary, setSummary] = useState("");
  const [onLanding, setOnLanding] = useState(true);
  const [onHome, setOnHome] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const create = () =>
    createPage("practice-area", { title: title.trim(), slug: slug || slugify(title), meta: { contacts: contacts.join(", "), summary, landing: String(onLanding), home: String(onHome) } })
      .then((p) => router.push(editHref(p)))
      .catch((e) => setErr(errorText(e)));
  return (
    <Dialog
      title={["Name and address", "Key contacts", "Card for the landing grid"][step - 1]!}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={step === 1 ? onClose : () => setStep(step - 1)}>
            {step === 1 ? "Cancel" : "Back"}
          </Button>
          {step < 3 ? (
            <Button variant="primary" disabled={!title.trim()} onClick={() => setStep(step + 1)}>
              Next
            </Button>
          ) : (
            <Button variant="primary" onClick={create}>
              Create draft page
            </Button>
          )}
        </>
      }
    >
      <Steps step={step} of={3} />
      {step === 1 && (
        <>
          <Field label="Practice area name">
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Aviation" className={inputClass} />
          </Field>
          <Field label="Address" hint="The address is made from the name. You can change it here.">
            <span className="flex items-center rounded-lg border border-black/15 bg-white pl-3 text-[15px] text-stone">
              spaajibade.com/practice-areas/
              <input value={slug || slugify(title)} onChange={(e) => setSlug(slugify(e.target.value))} className="h-11 min-w-0 flex-1 bg-transparent pr-3 text-ink outline-none" aria-label="Address" />
            </span>
          </Field>
          <p className="mt-4 rounded-lg bg-black/[0.03] px-4 py-3 text-sm">Starts from the practice area template · 8 sections</p>
        </>
      )}
      {step === 2 && (
        <div className="divide-y divide-black/[0.06] rounded-xl border border-black/10">
          {LAWYERS.map((l) => (
            <label key={l.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-[15px] hover:bg-black/[0.02]">
              <input type="checkbox" checked={contacts.includes(l.name)} onChange={(e) => setContacts(e.target.checked ? [...contacts, l.name] : contacts.filter((c) => c !== l.name))} className="size-4 accent-[#526d80]" />
              {l.name}
            </label>
          ))}
          <p className="px-4 py-3 text-xs text-stone">Key contacts show at the bottom of the area page with their email.</p>
        </div>
      )}
      {step === 3 && (
        <>
          <Field label="Summary" hint="One line, shown on the card.">
            <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} className={textareaClass} />
          </Field>
          <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-black/10">
            <ToggleRow label="Add to the landing grid" checked={onLanding} onChange={setOnLanding} />
            <ToggleRow label="Add to the Home grid" checked={onHome} onChange={setOnHome} />
          </div>
          <p className="mt-2 text-xs text-stone">It is saved as a draft. Nothing is public until you publish.</p>
        </>
      )}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}

/* Our People */

const GROUPS: PersonGroup[] = ["Management", "Partners", "Associates", "Consultants"];

export function PeopleView() {
  const { data, error, loading, reload } = useAsync(() => listPages("person"), [], "pages:person");
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [group, setGroup] = useState<PersonGroup | "all">("all");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const rows = useMemo(
    () => (data ?? []).filter((p) => (group === "all" || p.meta?.group === group) && `${p.title} ${p.meta?.title} ${p.meta?.areas}`.toLowerCase().includes(q.toLowerCase())),
    [data, group, q],
  );
  return (
    <div>
      <PageHeader
        title="Our People"
        chip={<CountChip>{data?.length ?? "…"} profiles</CountChip>}
        meta="4 groups · Published 2 days ago by Ada"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add person
          </Button>
        }
      />
      <LandingTabs landingId="people-landing" tabs={[{ value: "all", label: `All people (${data?.length ?? 0})` }]} value={tab} onChange={setTab}>
        <SearchBox value={q} onChange={setQ} placeholder="Search people by name, title or practice area" />
        <div className="mt-4">
          <Chips options={[{ value: "all" as const, label: `All ${data?.length ?? ""}` }, ...GROUPS.map((g) => ({ value: g, label: g }))]} value={group} onChange={setGroup} />
        </div>
        <LoadState loading={loading} error={error} onRetry={reload} label="people" />
        {data && (
          <div className="mt-4">
            <Table head={["Name", "Group", "Title", "Practice areas", "Status"]}>
              {rows.length ? (
                rows.map((p) => (
                  <RowLink
                    key={p.id}
                    href={editHref(p)}
                    cells={[
                      <span key="n" className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#526d80] text-xs font-semibold text-white">
                          {p.title
                            .replace(/^Dr\. /, "")
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")}
                        </span>
                        {p.title}
                      </span>,
                      p.meta?.group,
                      p.meta?.title,
                      p.meta?.areas,
                      statusPill(p),
                    ]}
                  />
                ))
              ) : (
                <EmptyRow colSpan={5}>Nobody matches.</EmptyRow>
              )}
            </Table>
          </div>
        )}
      </LandingTabs>
      {adding && <NewPerson onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewPerson({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("Associate");
  const [group, setGroup] = useState<PersonGroup>("Associates");
  const [areas, setAreas] = useState("");
  const [bio, setBio] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const create = () =>
    createPage("person", { title: name.trim(), slug: slugify(name), meta: { group, title, areas, bio } })
      .then((p) => router.push(editHref(p)))
      .catch((e) => setErr(errorText(e)));
  return (
    <Dialog
      title={["Their details", "Portrait and areas", "Biography"][step - 1]!}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={step === 1 ? onClose : () => setStep(step - 1)}>
            {step === 1 ? "Cancel" : "Back"}
          </Button>
          {step < 3 ? (
            <Button variant="primary" disabled={!name.trim()} onClick={() => setStep(step + 1)}>
              Next
            </Button>
          ) : (
            <Button variant="primary" onClick={create}>
              Create draft profile
            </Button>
          )}
        </>
      }
    >
      <Steps step={step} of={3} />
      {step === 1 && (
        <>
          <Field label="Name with post-nominals">
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ada Obi, FCIArb" className={inputClass} />
          </Field>
          <Field label="Title">
            <input value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
          </Field>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
            Group
            <Segmented options={GROUPS.map((g) => ({ value: g, label: g }))} value={group} onChange={setGroup} />
          </div>
        </>
      )}
      {step === 2 && (
        <>
          <Field label="Portrait" hint="Use the firm's backdrop, shoulders up, 4:5. Upload it in Media first.">
            <span className="flex h-11 items-center rounded-lg border border-dashed border-black/20 px-3 text-sm text-stone">No portrait yet · initials show until there is one</span>
          </Field>
          <Field label="Practice areas" hint="Separate with commas.">
            <input value={areas} onChange={(e) => setAreas(e.target.value)} className={inputClass} />
          </Field>
        </>
      )}
      {step === 3 && (
        <Field label="Biography" hint="You can format it in the profile editor later.">
          <textarea rows={6} value={bio} onChange={(e) => setBio(e.target.value)} className={textareaClass} />
        </Field>
      )}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}

/* Terms & Privacy and Other pages */

export function PageListView({ kind, title, meta, newLabel, intro }: { kind: PageKind | "other"; title: string; meta: string; newLabel: string; intro: string }) {
  const { data, error, loading, reload } = useAsync(() => (kind === "other" ? listOtherPages() : listPages(kind)), [kind], `pages:${kind}`);
  const [adding, setAdding] = useState(false);
  return (
    <div>
      <PageHeader
        title={title}
        chip={<CountChip>{data?.length ?? "…"} pages</CountChip>}
        meta={meta}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> {newLabel}
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="pages" />
      {data && (
        <div className="mt-7">
          <Table head={["Page", "Sections", "Last updated", "Address", "Status"]} footer={<p className="border-t border-black/10 px-5 py-3 text-xs text-stone">{intro}</p>}>
            {data.map((p) => (
              <RowLink key={p.id} href={editHref(p)} cells={[p.title, `${p.sections.length} sections`, `Updated ${fmtAgo(p.publishedAt)}`, <span key="a" className="text-sm text-stone">spaajibade.com{p.path}</span>, statusPill(p)]} />
            ))}
          </Table>
        </div>
      )}
      {adding && <NewPageDialog kind={kind === "other" ? "page" : kind} onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewPageDialog({ kind, onClose }: { kind: PageKind; onClose: () => void }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [err, setErr] = useState<string | null>(null);
  return (
    <Dialog
      title={kind === "legal" ? "New legal page" : "New page"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!title.trim()}
            onClick={() =>
              createPage(kind, { title: title.trim(), slug: slugify(title) })
                .then((p) => router.push(editHref(p)))
                .catch((e) => setErr(errorText(e)))
            }
          >
            Create draft
          </Button>
        </>
      }
    >
      <Field label="Page title" hint={title ? `spaajibade.com/${slugify(title)}/` : undefined}>
        <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "legal" ? "e.g. Cookie Policy" : "e.g. Alumni"} className={inputClass} />
      </Field>
      {kind === "legal" && <p className="mt-3 text-xs text-stone">Starts with a contents list and a “Last updated” line, both kept up to date for you.</p>}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}
