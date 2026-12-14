"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp, History, Plus, Trash2 } from "lucide-react";
import { can } from "@/lib/admin/api";
import {
  AWARD_FIELDS,
  awardProblem,
  createAward,
  deleteAward,
  discardAward,
  listAwards,
  orderAwards,
  publishAward,
  saveAward,
  type AwardDoc,
} from "@/lib/admin/awards";
import {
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
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

export function AwardsView() {
  const { user } = useAdminAuth();
  const [q, setQ] = useState("");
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
  const rows = (data?.awards ?? []).filter((award) =>
    award.title.toLowerCase().includes(needle),
  );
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
      <div className="mt-6">
        <SearchBox value={q} onChange={setQ} placeholder="Search awards" />
      </div>
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="awards"
      />
      {data && (
        <div className="mt-5">
          <Table head={["Award", "Directory", "Awarded to", "Year", "Status"]}>
            {rows.map((award) => (
              <tr
                key={award.id}
                className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
              >
                <td className="py-4 pl-5 pr-4">
                  <button
                    type="button"
                    className="text-left font-medium hover:underline"
                    onClick={() => setEditing(award)}
                  >
                    {award.title}
                  </button>
                </td>
                <td className="px-4 py-4 text-stone">
                  {name(award.directory, data.directories)}
                </td>
                <td className="px-4 py-4 text-stone">
                  {name(award.awardedTo, data.people)}
                </td>
                <td className="px-4 py-4 text-stone">{award.year}</td>
                <td className="px-4 py-4">
                  <AwardStatus award={award} />
                </td>
                <td className="pr-4 text-right">
                  <button
                    type="button"
                    aria-label={`Edit ${award.title}`}
                    onClick={() => setEditing(award)}
                    className="text-sm text-stone hover:text-ink"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={6}>
                {q ? "No award matches." : "No awards yet."}
              </EmptyRow>
            )}
          </Table>
        </div>
      )}
      {adding && (
        <NewAwardDialog
          onClose={() => setAdding(false)}
          onCreated={(award) => {
            setAdding(false);
            setEditing(award);
            showToast("Award created. Add the details now.");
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

function NewAwardDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (award: AwardDoc) => void;
}) {
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [directory, setDirectory] = useState("");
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
      onCreated(await createAward(title.trim(), Number(year), directory));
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
        <input
          value={year}
          onChange={(event) => setYear(event.target.value)}
          className={inputClass}
          inputMode="numeric"
        />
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
          variant="danger"
          disabled={busy || !canPublish}
          onClick={remove}
        >
          <Trash2 className="size-4" aria-hidden /> Delete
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
          changes={[]}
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
