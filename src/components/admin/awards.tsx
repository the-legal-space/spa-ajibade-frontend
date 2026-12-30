"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp, History, Pencil, Plus, Trash2 } from "lucide-react";
import { can } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";
import {
  AWARD_FIELDS,
  awardProblem,
  createAward,
  deleteAward,
  discardAward,
  getAward,
  listAwards,
  orderAwards,
  publishAward,
  saveAward,
  type AwardDoc,
} from "@/lib/admin/awards";
import {
  fieldText,
  readFields,
  refsFrom,
  writeFields,
  type SectionField,
} from "@/lib/admin/fields";
import { listPickOptions, type PickOption } from "@/lib/admin/pick-options";
import { useAdminAuth } from "@/components/admin/auth";
import { FieldList } from "@/components/admin/field-input";
import { OrderDialog } from "@/components/admin/order-dialog";
import { PublishDialog } from "@/components/admin/page-dialogs";
import { VersionsDialog } from "@/components/admin/versions-dialog";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  StatusPill,
  errorText,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

export function AwardsView() {
  const { user } = useAdminAuth();
  const [q, setQ] = useState("");
  const [directory, setDirectory] = useState("all");
  const [adding, setAdding] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [editing, setEditing] = useState<AwardDoc | null>(null);
  const [toast, showToast] = useToast();
  const canEdit = can(user, "edit_pages");
  const canPublish = can(user, "publish_pages");
  const { data, error, loading, reload } = useAsync(
    async () => {
      const [awards, directories, people] = await Promise.all([
        listAwards(),
        listPickOptions("directories"),
        listPickOptions("people"),
      ]);
      return { awards, directories, people };
    },
    [],
    "awards",
  );
  const needle = q.trim().toLowerCase();
  const rows = (data?.awards ?? [])
    .filter((award) => award.title.toLowerCase().includes(needle))
    .filter((award) => directory === "all" || award.directory === directory);
  // Newest first, like the site's "Awards by the years".
  const years = [...new Set(rows.map((award) => award.year))].sort((a, b) => b - a);
  const directoryOptions = [
    { value: "all", label: `All (${data?.awards.length ?? 0})` },
    ...(data?.directories ?? [])
      .map((option) => ({
        value: option.id,
        label: `${option.name} (${data?.awards.filter((award) => award.directory === option.id).length ?? 0})`,
        count: data?.awards.filter((award) => award.directory === option.id).length ?? 0,
      }))
      .filter((option) => option.count > 0)
      .map(({ value, label }) => ({ value, label })),
  ];
  const name = (id: string | null, options: PickOption[]) =>
    id ? (options.find((option) => option.id === id)?.name ?? id) : "The firm";

  return (
    <div>
      <PageHeader
        title="Awards"
        chip={<CountChip>{data?.awards.length ?? "…"} awards</CountChip>}
        meta="Rankings and recognition, with who each award was for"
        actions={
          <>
            {canPublish && data?.awards.length ? (
              <Button onClick={() => setOrdering(true)}>
                <ArrowDownUp className="size-4" aria-hidden /> Change the order
              </Button>
            ) : null}
            {canEdit ? (
              <Button variant="primary" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden /> Add award
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mt-4">
        <SearchBox value={q} onChange={setQ} placeholder="Search awards" />
      </div>
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="awards"
      />
      {data && (
        <>
          {directoryOptions.length > 2 && (
            <div className="mt-4">
              <Chips options={directoryOptions} value={directory} onChange={setDirectory} />
            </div>
          )}
          {years.map((year) => {
            const ofYear = rows.filter((award) => award.year === year);
            return (
              <section key={year} className="mt-4 rounded-2xl border border-[#eceef2] bg-white p-5">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  {year}
                  <span className="rounded-full bg-[#f2f4f7] px-2 py-0.5 text-xs font-medium text-[#475467]">
                    {ofYear.length} {ofYear.length === 1 ? "award" : "awards"}
                  </span>
                </h2>
                <ul className="mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                  {ofYear.map((award) => {
                    const badge = award.badge ? refsFrom(award._expanded as never)[award.badge]?.url ?? null : null;
                    return (
                      <li key={award.id}>
                        <button
                          type="button"
                          aria-label={`Edit ${award.title}`}
                          onClick={() => setEditing(award)}
                          className="group flex h-full w-full items-start gap-4 rounded-xl border border-[#eceef2] bg-white p-3 text-left transition-all hover:border-cobalt/40 hover:ring-2 hover:ring-cobalt/15"
                        >
                          <span className="flex size-[88px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#f0f2f5] bg-white">
                            {badge ? (
                              <img src={badge} alt="" className="size-full object-contain" />
                            ) : (
                              <span className="px-2 text-center text-[11px] text-[#98a2b3]">No badge yet</span>
                            )}
                          </span>
                          <span className="flex min-w-0 flex-1 flex-col gap-1.5 self-stretch">
                            <span className="text-[14.5px] font-medium leading-snug group-hover:text-cobalt">{award.title}</span>
                            <span className="text-[13px] text-[#667085]">
                              {name(award.directory, data.directories)} · {name(award.awardedTo, data.people)}
                            </span>
                            <span className="mt-auto flex items-center justify-between pt-1">
                              <AwardStatus award={award} />
                              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-cobalt">
                                <Pencil className="size-3.5" aria-hidden /> Edit
                              </span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          {!rows.length && (
            <p className="mt-4 rounded-2xl border border-dashed border-[#d0d5dd] bg-white p-8 text-center text-sm text-[#667085]">
              {q || directory !== "all" ? "No award matches." : "No awards yet."}
            </p>
          )}
        </>
      )}
      {adding && (
        <NewAwardDialog
          onClose={() => setAdding(false)}
          onCreated={(award, badgeSaved) => {
            setAdding(false);
            setEditing(award);
            reload();
            showToast(
              badgeSaved
                ? "Award created. Add the details now."
                : "Award created, but the badge wasn't saved. Choose it again here.",
            );
          }}
        />
      )}
      {ordering && data && (
        <OrderDialog
          title="Order of awards"
          items={data.awards.map((award) => ({
            id: award.id,
            name: award.title,
          }))}
          onClose={() => setOrdering(false)}
          onSave={async (ids) => {
            await orderAwards(ids);
            setOrdering(false);
            showToast("The new order is live.");
            reload();
          }}
        />
      )}
      {editing && (
        <AwardEditorDialog
          award={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            showToast("Saved.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

function AwardStatus({ award }: { award: AwardDoc }) {
  if (award.draftState.scheduledFor)
    return <StatusPill tone="amber">Scheduled</StatusPill>;
  if (award.draftState.hasDraft)
    return <StatusPill tone="amber">Draft changes</StatusPill>;
  return award.status === "published" ? (
    <StatusPill tone="dot">Published</StatusPill>
  ) : (
    <StatusPill tone="outline">Draft</StatusPill>
  );
}

const BADGE_FIELD = AWARD_FIELDS.filter((field) => field.key === "badge");
// Next year down to 1990: a list, so a slip of the keyboard can't make it 2062.
const AWARD_YEARS = Array.from(
  { length: new Date().getFullYear() + 2 - 1990 },
  (_, index) => String(new Date().getFullYear() + 1 - index),
);

function NewAwardDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (award: AwardDoc, badgeSaved: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [directory, setDirectory] = useState("");
  // The badge can be chosen here, so nobody has to find it after the award is made.
  const [badge, setBadge] = useState<SectionField[]>(() =>
    readFields(BADGE_FIELD, { badge: null }, {}),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(() => listPickOptions("directories"), []);
  const validYear = /^\d{4}$/.test(year) && Number(year) >= 1900;

  async function create() {
    setBusy(true);
    setError(null);
    try {
      let award = await createAward(title.trim(), Number(year), directory);
      let badgeSaved = true;
      if (badge[0]?.value) {
        // The award exists by now. If only the badge fails, carry on with it: trying again here would make a second one.
        try {
          const copy = structuredClone(award);
          writeFields(copy, badge);
          const saved = await saveAward(copy);
          award = DEMO ? saved : await getAward(award.id);
        } catch {
          badgeSaved = false;
        }
      }
      onCreated(award, badgeSaved);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="New award"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !title.trim() || !directory || !validYear}
            onClick={create}
          >
            Create
          </Button>
        </>
      }
    >
      <Field label="Award title">
        <input
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Year">
        <select
          value={year}
          onChange={(event) => setYear(event.target.value)}
          className={inputClass}
        >
          {AWARD_YEARS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </Field>
      <LoadState
        loading={loading}
        error={loadError}
        onRetry={reload}
        label="recognition directories"
      />
      {data && (
        <Field label="Recognition directory">
          <select
            value={directory}
            onChange={(event) => setDirectory(event.target.value)}
            className={inputClass}
          >
            <option value="">Choose one</option>
            {data.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="mt-4">
        <FieldList fields={badge} onChange={setBadge} />
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function AwardEditorDialog({
  award,
  onClose,
  onSaved,
}: {
  award: AwardDoc;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAdminAuth();
  const [draft, setDraft] = useState<AwardDoc>(() => structuredClone(award));
  const [fields, setFields] = useState<SectionField[]>(() =>
    readFields(AWARD_FIELDS, award, refsFrom(award._expanded)),
  );
  // The fields as opened, so the publish box can list only what changed.
  const [before] = useState<SectionField[]>(() =>
    readFields(AWARD_FIELDS, award, refsFrom(award._expanded)),
  );
  const changes = fields
    .filter((f) => {
      const was = before.find((b) => b.key === f.key);
      return !was || fieldText(was) !== fieldText(f);
    })
    .map((f): [string, string] => [f.label, fieldText(f).slice(0, 120) || "(empty)"]);
  const [publishing, setPublishing] = useState(false);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = can(user, "edit_pages");
  const canPublish = can(user, "publish_pages");
  const dirty = JSON.stringify(draft) !== JSON.stringify(award);
  const validation = awardProblem(draft);

  useEffect(() => {
    setDraft(structuredClone(award));
    setFields(readFields(AWARD_FIELDS, award, refsFrom(award._expanded)));
  }, [award]);

  function changeFields(next: SectionField[]) {
    const copy = structuredClone(draft);
    writeFields(copy, next);
    setDraft(copy);
    setFields(next);
  }

  async function saveDraft() {
    setBusy(true);
    setError(null);
    try {
      await saveAward(draft);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function publish(at?: string) {
    setBusy(true);
    setError(null);
    try {
      await publishAward(draft, at);
      setPublishing(false);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function discard() {
    setBusy(true);
    setError(null);
    try {
      await discardAward(draft.id);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this award? It stays in Trash for 30 days."))
      return;
    setBusy(true);
    setError(null);
    try {
      await deleteAward(draft.id);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={draft.title || "New award"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
          {draft.draftState.hasDraft && canPublish ? (
            <Button disabled={busy} onClick={discard}>
              Discard draft
            </Button>
          ) : null}
          {dirty && canEdit ? (
            <Button disabled={busy || !!validation} onClick={saveDraft}>
              Save draft
            </Button>
          ) : null}
          {canPublish ? (
            <Button
              variant="primary"
              disabled={
                busy || !!validation || (!dirty && draft.status === "published")
              }
              onClick={() => setPublishing(true)}
            >
              Publish
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !canPublish} onClick={() => setHistory(true)}>
          <History className="size-4" aria-hidden /> Version history
        </Button>
        <Button
          variant="ghost"
          className="text-danger hover:text-danger"
          disabled={busy || !canPublish}
          onClick={remove}
        >
          <Trash2 className="size-4" aria-hidden /> Delete award
        </Button>
      </div>
      <div className="mt-5">
        <FieldList fields={fields} onChange={changeFields} />
      </div>
      {validation && (
        <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {validation}
        </p>
      )}
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      {publishing && (
        <PublishDialog
          title={`Publish ${draft.title}?`}
          changes={changes}
          issues={validation ? [validation] : []}
          onClose={() => setPublishing(false)}
          onConfirm={publish}
        />
      )}
      {history && (
        <VersionsDialog
          path={`${AWARDS_PATH}/${draft.id}`}
          onClose={() => setHistory(false)}
          onRestored={() => {
            setHistory(false);
            onSaved();
          }}
        />
      )}
    </Dialog>
  );
}

const AWARDS_PATH = "/admin/content/awards";
