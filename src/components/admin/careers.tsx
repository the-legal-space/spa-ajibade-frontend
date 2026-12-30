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
import { LandingTabs } from "@/components/admin/page-lists";
import { RichText } from "@/components/admin/rich-text";
import {
  Button,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  StatusPill,
  Table,
  errorText,
  fmtDate,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

/** Where applications go when a role doesn't name another address. */
const HR_EMAIL = "hr@spaajibade.com";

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
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Editing | null>(null);
  const [editingMessage, setEditingMessage] = useState(false);
  const [toast, showToast] = useToast();

  const jobs = data?.jobs ?? [];
  const count = (status: JobStatus) =>
    jobs.filter((job) => statusOf(job) === status).length;
  const shown = jobs.filter((job) =>
    job.title.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const nameIn = (list: { id: string; name: string }[], id: string | null) =>
    list.find((item) => item.id === id)?.name ?? "—";

  return (
    <div>
      <PageHeader
        title="Careers"
        chip={
          data && (
            <CountChip>
              {count("open")} {count("open") === 1 ? "role" : "roles"} live
            </CountChip>
          )
        }
        meta={`Roles on the website. Applications go to ${HR_EMAIL} by email.`}
        actions={
          can(user, "careers") && (
            <Button
              variant="primary"
              onClick={() =>
                setEditing({
                  job: null,
                  fields: { ...newJob(), closingDate: null, autoClose: false },
                })
              }
            >
              <Plus className="size-4" aria-hidden /> Add role
            </Button>
          )
        }
      />
      <LandingTabs
        landingId="careers-landing"
        tabs={[{ value: "all", label: "Roles" }]}
        value={tab}
        onChange={setTab}
      >
        {tab === "all" && (
          <>
            {jobs.length > 6 && (
              <div className="mb-4">
                <SearchBox value={q} onChange={setQ} placeholder="Search roles" />
              </div>
            )}
            <LoadState
              loading={loading && !data}
              error={error}
              onRetry={reload}
              label="roles"
            />
            {data && (
              <>
                <div>
                  <Table head={["Role", "Office", "Type", "Closes", ""]}>
                    {shown.map((job) => {
                      const status = statusOf(job);
                      return (
                        <tr
                          key={job.id}
                          className="border-b border-[#f0f2f5] last:border-0 hover:bg-[#f5f7fa]"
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
                            {JOB_TYPES.find(
                              ([key]) => key === job.employmentType,
                            )?.[1] ?? "—"}
                          </td>
                          <td className="whitespace-nowrap px-4">
                            {job.closingDate ? fmtDate(job.closingDate) : "—"}
                          </td>
                          <td className="px-4">
                            {/* Only roles left over from before show this: new ones go straight on the site. */}
                            {status !== "open" && (
                              <StatusPill tone="outline">
                                Not on the website
                              </StatusPill>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {!shown.length && (
                      <EmptyRow colSpan={5}>
                        {q
                          ? `No role matches “${q}”.`
                          : "No roles on the website. Visitors see the message below."}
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
        className="w-full rounded-2xl border border-[#eceef2] bg-white px-4 py-3 text-left text-[15px] hover:border-black/25"
      >
        <span className="font-medium">{message.title}</span>
        <span className="line-clamp-2 block text-stone">
          {plain(message.body) || "No message yet. Click to write one."}
        </span>
      </button>
      <p className="mt-2 text-xs text-stone">
        Careers shows this instead of the list when there are no roles.
      </p>
    </section>
  );
}

function RoleDialog({
  editing,
  openings,
  onClose,
  onDone,
}: {
  editing: Editing;
  openings: Openings;
  onClose: () => void;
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
    if (!job) return;
    const question =
      status === "draft"
        ? `Delete the draft “${job.title}”?`
        : `Take “${job.title}” off the website?`;
    if (!window.confirm(`${question} It stays in Trash for 30 days.`)) return;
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
            <Button
              variant="ghost"
              className="mr-auto px-2 text-danger hover:text-danger"
              disabled={busy}
              onClick={remove}
            >
              Delete role
            </Button>
          )}
          <Button variant="ghost" className={job ? undefined : "mr-auto"} onClick={onClose}>
            Close
          </Button>
          {/* A role already on the website is changed with Save changes; a draft would take it down. */}
          {!(job && status === "open") && (
            <Button
              disabled={busy}
              onClick={() => save("draft", "Saved as a draft. It's not on the website.")}
            >
              Save draft
            </Button>
          )}
          <Button
            variant="primary"
            disabled={busy || datePassed}
            onClick={() =>
              save(
                "open",
                job && status === "open"
                  ? "Saved. The website shows the change."
                  : `${title} is on the Careers page.`,
              )
            }
          >
            {job && status === "open" ? "Save changes" : "Publish"}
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
        label="Closing date (optional)"
        hint={
          datePassed
            ? "This date has passed. Pick a new one, or clear it."
            : "The role comes off the website after this day."
        }
      >
        <input
          type="date"
          value={closesSoon}
          onChange={(e) =>
            // With a date, the role comes off by itself; without one, it stays until it's deleted.
            set({ closingDate: e.target.value || null, autoClose: !!e.target.value })
          }
          className={inputClass}
        />
      </Field>
      {fields.applyBy === "form" ? (
        <Field label="Link to the application form">
          <input
            value={fields.applyUrl ?? ""}
            onChange={(e) => set({ applyUrl: e.target.value.trim() || null })}
            placeholder="https://"
            className={inputClass}
          />
        </Field>
      ) : (
        <Field
          label="Applications go to"
          hint={`People apply by email. Leave empty to use ${HR_EMAIL}.`}
        >
          <input
            type="email"
            value={fields.applyEmail ?? ""}
            onChange={(e) => set({ applyEmail: e.target.value || null })}
            placeholder={HR_EMAIL}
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
