"use client";

import { useEffect, useState } from "react";
import { ArrowDownUp, History, Plus, Trash2 } from "lucide-react";
import { can } from "@/lib/admin/api";
import {
  COLLECTION_FIELDS,
  COLLECTION_LABEL,
  collectionProblem,
  collectionTitle,
  createCollection,
  deleteCollection,
  discardCollection,
  listCollections,
  orderCollections,
  publishCollection,
  saveCollection,
  type CollectionDoc,
  type CollectionKind,
} from "@/lib/admin/responsible-business-collections";
import {
  readFields,
  refsFrom,
  writeFields,
  type SectionField,
} from "@/lib/admin/fields";
import { useAdminAuth } from "@/components/admin/auth";
import { FieldList } from "@/components/admin/field-input";
import { OrderDialog } from "@/components/admin/order-dialog";
import { PublishDialog } from "@/components/admin/page-dialogs";
import { VersionsDialog } from "@/components/admin/versions-dialog";
import {
  ResponsibleBusinessTabs,
  type ResponsibleBusinessView,
} from "@/components/admin/responsible-business-nav";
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

const TITLES: Record<CollectionKind, { title: string; meta: string }> = {
  cause: { title: "Causes", meta: "The causes stories can be grouped under" },
  partner: {
    title: "Partner organisations",
    meta: "The organisations that support the firm's work",
  },
  "pro-bono": {
    title: "Pro bono highlights",
    meta: "The firm's selected pro bono work",
  },
};

export function CollectionView({ kind }: { kind: CollectionKind }) {
  const { user } = useAdminAuth();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [editing, setEditing] = useState<CollectionDoc | null>(null);
  const [toast, showToast] = useToast();
  const canEdit = can(user, "edit_pages");
  const canPublish = can(user, "publish_pages");
  const { data, error, loading, reload } = useAsync(
    () => listCollections(kind),
    [kind],
    `responsible-business:${kind}`,
  );
  const needle = q.trim().toLowerCase();
  const rows = (data ?? []).filter((doc) =>
    collectionTitle(kind, doc).toLowerCase().includes(needle),
  );
  const view: ResponsibleBusinessView =
    kind === "cause" ? "causes" : kind === "partner" ? "partners" : "pro-bono";

  return (
    <div>
      <PageHeader
        title="Responsible Business"
        chip={<CountChip>{data?.length ?? "…"} records</CountChip>}
        meta={TITLES[kind].meta}
        actions={
          <>
            {canPublish && data?.length ? (
              <Button onClick={() => setOrdering(true)}>
                <ArrowDownUp className="size-4" aria-hidden /> Change the order
              </Button>
            ) : null}
            {canEdit ? (
              <Button variant="primary" onClick={() => setAdding(true)}>
                <Plus className="size-4" aria-hidden /> Add{" "}
                {COLLECTION_LABEL[kind].toLowerCase()}
              </Button>
            ) : null}
          </>
        }
      />

      <ResponsibleBusinessTabs
        active={view}
        counts={{ [view]: data?.length }}
      />

      <div className="mt-6">
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder={`Search ${TITLES[kind].title.toLowerCase()}`}
        />
      </div>
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label={TITLES[kind].title.toLowerCase()}
      />

      {data && (
        <div className="mt-5">
          <Table head={["Name", "Description", "Status"]}>
            {rows.map((doc) => (
              <tr
                key={doc.id}
                className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
              >
                <td className="py-4 pl-5 pr-4">
                  <button
                    type="button"
                    className="text-left font-medium hover:underline"
                    onClick={() => setEditing(doc)}
                  >
                    {collectionTitle(kind, doc)}
                  </button>
                </td>
                <td className="max-w-[380px] px-4 py-4 text-sm text-stone">
                  {kind === "pro-bono"
                    ? doc.summary || "—"
                    : doc.description || "—"}
                </td>
                <td className="px-4 py-4">
                  <CollectionStatus doc={doc} />
                </td>
                <td className="pr-4 text-right">
                  <button
                    type="button"
                    aria-label={`Edit ${collectionTitle(kind, doc)}`}
                    onClick={() => setEditing(doc)}
                    className="text-sm text-stone hover:text-ink"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <EmptyRow colSpan={4}>
                {q ? "No record matches." : "No records yet."}
              </EmptyRow>
            )}
          </Table>
        </div>
      )}

      {adding && (
        <NewCollectionDialog
          kind={kind}
          onClose={() => setAdding(false)}
          onCreated={(doc) => {
            setAdding(false);
            setEditing(doc);
            showToast("Record created. Add its details now.");
          }}
        />
      )}
      {ordering && data && (
        <OrderDialog
          title={`Order of ${TITLES[kind].title.toLowerCase()}`}
          items={data.map((doc) => ({
            id: doc.id,
            name: collectionTitle(kind, doc),
          }))}
          onClose={() => setOrdering(false)}
          onSave={async (ids) => {
            await orderCollections(kind, ids);
            setOrdering(false);
            showToast("The new order is live.");
            reload();
          }}
        />
      )}
      {editing && (
        <CollectionEditorDialog
          kind={kind}
          doc={editing}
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

function CollectionStatus({ doc }: { doc: CollectionDoc }) {
  if (doc.draftState.scheduledFor) {
    return <StatusPill tone="amber">Scheduled</StatusPill>;
  }
  if (doc.draftState.hasDraft) {
    return <StatusPill tone="amber">Draft changes</StatusPill>;
  }
  return doc.status === "published" ? (
    <StatusPill tone="dot">Live</StatusPill>
  ) : (
    <StatusPill tone="outline">Draft</StatusPill>
  );
}

function NewCollectionDialog({
  kind,
  onClose,
  onCreated,
}: {
  kind: CollectionKind;
  onClose: () => void;
  onCreated: (doc: CollectionDoc) => void;
}) {
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      onCreated(await createCollection(kind, title.trim()));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={`New ${COLLECTION_LABEL[kind].toLowerCase()}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !title.trim()}
            onClick={create}
          >
            Create
          </Button>
        </>
      }
    >
      <Field label={kind === "pro-bono" ? "Title" : "Name"}>
        <input
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className={inputClass}
        />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function CollectionEditorDialog({
  kind,
  doc,
  onClose,
  onSaved,
}: {
  kind: CollectionKind;
  doc: CollectionDoc;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { user } = useAdminAuth();
  const [draft, setDraft] = useState<CollectionDoc>(() => structuredClone(doc));
  const [fields, setFields] = useState<SectionField[]>(() =>
    readFields(COLLECTION_FIELDS[kind], doc, refsFrom(doc._expanded)),
  );
  const [publishing, setPublishing] = useState(false);
  const [history, setHistory] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canEdit = can(user, "edit_pages");
  const canPublish = can(user, "publish_pages");
  const dirty = JSON.stringify(draft) !== JSON.stringify(doc);
  const validation = collectionProblem(kind, draft);

  useEffect(() => {
    setDraft(structuredClone(doc));
    setFields(
      readFields(COLLECTION_FIELDS[kind], doc, refsFrom(doc._expanded)),
    );
  }, [doc, kind]);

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
      await saveCollection(kind, draft);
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
      await publishCollection(kind, draft, at);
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
      await discardCollection(kind, draft.id);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm("Delete this record? It stays in Trash for 30 days."))
      return;
    setBusy(true);
    setError(null);
    try {
      await deleteCollection(kind, draft.id);
      onSaved();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={
        collectionTitle(kind, draft) ||
        `New ${COLLECTION_LABEL[kind].toLowerCase()}`
      }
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
          title={`Publish ${collectionTitle(kind, draft)}?`}
          changes={[]}
          issues={validation ? [validation] : []}
          onClose={() => setPublishing(false)}
          onConfirm={publish}
        />
      )}
      {history && (
        <VersionsDialog
          path={`${kind === "cause" ? "/admin/content/causes" : kind === "partner" ? "/admin/content/partners" : "/admin/content/pro-bono"}/${draft.id}`}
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
