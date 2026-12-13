"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { can } from "@/lib/admin/api";
import {
  JOB_TYPES,
  WORK_MODES,
  deleteJob,
  jobProblem,
  listOpenings,
  newJob,
  saveJob,
  saveNoOpenings,
  statusOf,
  type Job,
  type JobFields,
  type JobStatus,
  type NoOpenings,
  type Openings,
} from "@/lib/admin/jobs";
import { useAdminAuth } from "@/components/admin/auth";
import { ApplicationsView } from "@/components/admin/applications";
import { LandingTabs } from "@/components/admin/page-lists";
import { RichText } from "@/components/admin/rich-text";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  fmtDate,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const STATUS: Record<JobStatus, string> = {
  open: "Open",
  closed: "Closed",
  draft: "Draft",
};

type Editing = { job: Job | null; fields: JobFields };

const fieldsOf = (job: Job): JobFields => ({
  title: job.title,
  office: job.office,
  practiceArea: job.practiceArea,
  employmentType: job.employmentType,
  workMode: job.workMode,
  description: job.description,
  requirements: job.requirements,
  experience: job.experience,
  closingDate: job.closingDate,
  autoClose: job.autoClose,
  applyBy: job.applyBy,
  applyEmail: job.applyEmail,
  applySubject: job.applySubject,
  applyUrl: job.applyUrl,
});

export function CareersView() {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(
    listOpenings,
    [],
    "openings",
  );
  const [tab, setTab] = useState<"all" | "applications" | "landing">("all");
  const [filter, setFilter] = useState<JobStatus | "all">("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editingMessage, setEditingMessage] = useState(false);
  const [toast, showToast] = useToast();

  const jobs = data?.jobs ?? [];
  const count = (status: JobStatus) =>
    jobs.filter((job) => statusOf(job) === status).length;
  const shown = jobs.filter(
    (job) =>
      (filter === "all" || statusOf(job) === filter) &&
      job.title.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const nameIn = (list: { id: string; name: string }[], id: string | null) =>
    list.find((item) => item.id === id)?.name ?? "—";

  return (
    <div>
      <PageHeader
        title="Careers"
        chip={data && <CountChip>{count("open")} open</CountChip>}
        meta="Open roles and the people who applied"
        actions={
          can(user, "careers") && (
            <Button
              variant="primary"
              onClick={() => setEditing({ job: null, fields: newJob() })}
            >
              <Plus className="size-4" aria-hidden /> New role
            </Button>
          )
        }
      />
      <LandingTabs
        landingId="careers-landing"
        tabs={[
          { value: "all", label: "Roles" },
          { value: "applications", label: "Applications" },
        ]}
        value={tab}
        onChange={setTab}
      >
        {tab === "applications" && <ApplicationsView />}
        {tab === "all" && (
          <>
            <SearchBox value={q} onChange={setQ} placeholder="Search roles" />
            <div className="mt-4">
              <Chips
                options={[
                  { value: "all", label: "All" },
                  { value: "open", label: `Open (${count("open")})` },
                  { value: "closed", label: `Closed (${count("closed")})` },
                  { value: "draft", label: `Drafts (${count("draft")})` },
                ]}
                value={filter}
                onChange={setFilter}
              />
            </div>
            <LoadState
              loading={loading && !data}
              error={error}
              onRetry={reload}
              label="roles"
            />
            {data && (
              <>
                <div className="mt-4">
                  <Table
                    head={[
                      "Role",
                      "Office",
                      "Practice area",
                      "Type",
                      "Closes",
                      "Status",
                    ]}
                  >
                    {shown.map((job) => {
                      const status = statusOf(job);
                      return (
                        <tr
                          key={job.id}
                          className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
                        >
                          <td className="px-4 py-4 pl-5 font-medium">
                            <button
                              type="button"
                              onClick={() =>
                                setEditing({ job, fields: fieldsOf(job) })
                              }
                              className="text-left hover:underline"
                            >
                              {job.title}
                            </button>
                          </td>
                          <td className="px-4">
                            {nameIn(data.offices, job.office)}
                          </td>
                          <td className="px-4">
                            {nameIn(data.areas, job.practiceArea)}
                          </td>
                          <td className="px-4">
                            {JOB_TYPES.find(
                              ([key]) => key === job.employmentType,
                            )?.[1] ?? "—"}
                          </td>
                          <td className="whitespace-nowrap px-4">
                            {job.closingDate ? fmtDate(job.closingDate) : "—"}
                          </td>
                          <td className="px-4">
                            <StatusPill
                              tone={status === "open" ? "dot" : "outline"}
                            >
                              {STATUS[status]}
                            </StatusPill>
                          </td>
                          <td />
                        </tr>
                      );
                    })}
                    {!shown.length && (
                      <EmptyRow colSpan={6}>
                        {q ? `No role matches “${q}”.` : "No roles here."}
                      </EmptyRow>
                    )}
                  </Table>
                </div>
                <NoOpeningsCard
                  message={data.noOpenings}
                  onEdit={() => setEditingMessage(true)}
                />
              </>
            )}
          </>
        )}
      </LandingTabs>
      {editing && data && (
        <RoleDialog
          editing={editing}
          openings={data}
          onClose={() => setEditing(null)}
          onCopy={(job) =>
            setEditing({
              job: null,
              fields: {
                ...fieldsOf(job),
                title: `${job.title} (copy)`,
                closingDate: newJob().closingDate,
              },
            })
          }
          onDone={(message) => {
            setEditing(null);
            showToast(message);
            reload();
          }}
        />
      )}
      {editingMessage && data && (
        <NoOpeningsDialog
          message={data.noOpenings}
          onClose={() => setEditingMessage(false)}
          onSaved={() => {
            setEditingMessage(false);
            showToast("Published. It shows when no role is open.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

const plain = (html: string) => html.replace(/<[^>]+>/g, " ").trim();

function NoOpeningsCard({
  message,
  onEdit,
}: {
  message: NoOpenings;
  onEdit: () => void;
}) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-semibold">When no roles are open</h2>
      <button
        type="button"
        onClick={onEdit}
        className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-left text-[15px] hover:border-black/25"
      >
        <span className="font-medium">{message.title}</span>
        <span className="line-clamp-2 block text-stone">
          {plain(message.body) || "No message yet. Click to write one."}
        </span>
      </button>
      <p className="mt-2 text-xs text-stone">
        Careers shows this instead of the list. Closed roles stay above, so you
        can reopen or copy them.
      </p>
    </section>
  );
}

function RoleDialog({
  editing,
  openings,
  onClose,
  onCopy,
  onDone,
}: {
  editing: Editing;
  openings: Openings;
  onClose: () => void;
  onCopy: (job: Job) => void;
  onDone: (message: string) => void;
}) {
  const { job } = editing;
  const [fields, setFields] = useState(() => ({
    ...editing.fields,
    office: editing.fields.office ?? openings.offices[0]?.id ?? null,
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = job ? statusOf(job) : "draft";
  const set = (patch: Partial<JobFields>) =>
    setFields((current) => ({ ...current, ...patch }));

  async function save(next: JobStatus, message: string) {
    const problem = jobProblem(fields);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveJob(job, fields, next);
      onDone(message);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (
      !job ||
      !window.confirm(`Delete “${job.title}”? It stays in Trash for 30 days.`)
    )
      return;
    setBusy(true);
    try {
      await deleteJob(job.id);
      onDone(`Deleted ${job.title}.`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const title = fields.title.trim();
  const closesSoon = fields.closingDate?.slice(0, 10) ?? "";
  // Reopening a role whose date has passed would close it again at once.
  const datePassed =
    fields.autoClose &&
    !!closesSoon &&
    new Date(`${closesSoon}T23:59:00+01:00`).getTime() < Date.now();

  return (
    <Dialog
      title={job ? job.title : "New role"}
      onClose={onClose}
      wide
      footer={
        <>
          {job && (
            <span className="mr-auto flex gap-1">
              <Button
                variant="ghost"
                className="px-2"
                onClick={() => onCopy(job)}
              >
                Copy
              </Button>
              <Button
                variant="ghost"
                className="px-2 text-danger hover:text-danger"
                disabled={busy}
                onClick={remove}
              >
                Delete
              </Button>
            </span>
          )}
          {status === "open" && (
            <Button
              disabled={busy}
              onClick={() => save("closed", `${title} is closed.`)}
            >
              Close role now
            </Button>
          )}
          {status === "draft" && (
            <Button
              disabled={busy}
              onClick={() => save("draft", "Draft saved.")}
            >
              Save draft
            </Button>
          )}
          <Button
            variant="primary"
            disabled={busy || datePassed}
            onClick={() => save("open", `${title} is live on Careers.`)}
          >
            {status === "open"
              ? "Publish changes"
              : status === "closed"
                ? "Reopen"
                : "Publish"}
          </Button>
        </>
      }
    >
      <Field label="Title">
        <input
          autoFocus
          value={fields.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="For example: Associate, Tax"
          className={inputClass}
        />
      </Field>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Choice
          label="Office"
          value={fields.office}
          options={openings.offices.map((o) => [o.id, o.name])}
          onChange={(office) => set({ office })}
        />
        <Choice
          label="Practice area"
          empty="Any"
          value={fields.practiceArea}
          options={openings.areas.map((a) => [a.id, a.name])}
          onChange={(practiceArea) => set({ practiceArea })}
        />
        <Choice
          label="Type"
          value={fields.employmentType}
          options={JOB_TYPES}
          onChange={(type) => set({ employmentType: type ?? "full_time" })}
        />
        <Choice
          label="Where they work"
          value={fields.workMode}
          options={WORK_MODES}
          onChange={(mode) => set({ workMode: mode ?? "onsite" })}
        />
      </div>
      <Labelled label="About the role">
        <RichText
          label="About the role"
          value={fields.description}
          onChange={(description) => set({ description })}
        />
      </Labelled>
      <Labelled label="What we're looking for">
        <RichText
          label="What we're looking for"
          value={fields.requirements ?? ""}
          onChange={(text) => set({ requirements: text || null })}
        />
      </Labelled>
      <Field
        label="Experience (optional)"
        hint="A short line, such as 2 to 4 years' post-call."
      >
        <input
          value={fields.experience ?? ""}
          onChange={(e) => set({ experience: e.target.value || null })}
          className={inputClass}
        />
      </Field>
      <Field
        label="Closing date"
        hint={
          datePassed
            ? "This date has passed. Pick a new one to open the role."
            : undefined
        }
      >
        <input
          type="date"
          value={closesSoon}
          onChange={(e) => set({ closingDate: e.target.value || null })}
          className={inputClass}
        />
      </Field>
      <div className="mt-3 rounded-xl border border-black/10">
        <ToggleRow
          label="Close by itself at the end of that day"
          hint="It comes off the Careers page at 23:59, Lagos time."
          checked={fields.autoClose}
          onChange={(autoClose) => set({ autoClose })}
        />
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 text-sm font-medium">
        How people apply
        <Segmented
          value={fields.applyBy}
          onChange={(applyBy) => set({ applyBy })}
          options={[
            { value: "email", label: "By email" },
            { value: "form", label: "With a form" },
          ]}
        />
      </div>
      {fields.applyBy === "email" ? (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Email" hint="Leave empty to use the HR address.">
            <input
              type="email"
              value={fields.applyEmail ?? ""}
              onChange={(e) => set({ applyEmail: e.target.value || null })}
              className={inputClass}
            />
          </Field>
          <Field label="Subject line (optional)">
            <input
              value={fields.applySubject ?? ""}
              onChange={(e) => set({ applySubject: e.target.value || null })}
              placeholder={title || "Associate, Tax"}
              className={inputClass}
            />
          </Field>
        </div>
      ) : (
        <Field label="Link to the form">
          <input
            value={fields.applyUrl ?? ""}
            onChange={(e) => set({ applyUrl: e.target.value.trim() || null })}
            placeholder="https://"
            className={inputClass}
          />
        </Field>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}

function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4">
      <span className="block text-sm font-medium">{label}</span>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Choice({
  label,
  value,
  options,
  empty,
  onChange,
}: {
  label: string;
  value: string | null;
  options: [string, string][];
  /** Says what leaving it unset means. Without it, something has to be chosen. */
  empty?: string;
  onChange: (value: string | null) => void;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium">{label}</span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className={`mt-1.5 ${inputClass}`}
      >
        {empty && <option value="">{empty}</option>}
        {options.map(([key, name]) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function NoOpeningsDialog({
  message,
  onClose,
  onSaved,
}: {
  message: NoOpenings;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(message);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function publish() {
    setBusy(true);
    setError(null);
    try {
      await saveNoOpenings(draft);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="When no roles are open"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !draft.title.trim()}
            onClick={publish}
          >
            Publish
          </Button>
        </>
      }
    >
      <Field label="Heading">
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          className={inputClass}
        />
      </Field>
      <Labelled label="Message">
        <RichText
          label="Message"
          value={draft.body}
          onChange={(body) => setDraft((old) => ({ ...old, body }))}
        />
      </Labelled>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Button">
          <input
            value={draft.ctaLabel}
            onChange={(e) => setDraft({ ...draft, ctaLabel: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="CVs go to" hint="Leave empty to use the HR address.">
          <input
            type="email"
            value={draft.email ?? ""}
            onChange={(e) =>
              setDraft({ ...draft, email: e.target.value || null })
            }
            className={inputClass}
          />
        </Field>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
