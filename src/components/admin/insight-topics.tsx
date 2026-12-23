"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import {
  deleteTopic,
  listTopics,
  orderTopics,
  saveTopic,
  type Topic,
} from "@/lib/admin/posts";
import { MoveButtons } from "@/components/admin/insight-categories";
import {
  Button,
  Dialog,
  Field,
  LoadState,
  errorText,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const postsText = (count: number) => `${count} ${count === 1 ? "post" : "posts"}`;

/** What posts are about, beside their practice areas. Readers can filter the Insights page by them. */
export function TopicsView() {
  const { data, setData, error, loading, reload } = useAsync(listTopics, [], "topics");
  const [editing, setEditing] = useState<Topic | "new" | null>(null);
  const [toast, showToast] = useToast();
  const topics = data ?? [];

  async function move(from: number, by: number) {
    const next = [...topics];
    const [item] = next.splice(from, 1);
    next.splice(from + by, 0, item!);
    setData(next);
    try {
      await orderTopics(next.map((t) => t.id));
    } catch (err) {
      showToast(errorText(err));
      reload();
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-sm text-stone">
          Add topics to a post from its settings. The Insights page lists the ones in use, in this
          order.
        </p>
        <Button className="shrink-0" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> New topic
        </Button>
      </div>
      <LoadState loading={loading && !data} error={error} onRetry={reload} label="topics" />
      {data && !topics.length && (
        <p className="rounded-2xl border border-[#eceef2] bg-white px-5 py-8 text-center text-sm text-stone">
          No topics yet.
        </p>
      )}
      {topics.length > 0 && (
        <ul className="divide-y divide-black/[0.06] rounded-2xl border border-[#eceef2] bg-white">
          {topics.map((topic, i) => (
            <li key={topic.id} className="flex items-center gap-4 px-5 py-3">
              <button
                type="button"
                onClick={() => setEditing(topic)}
                className="min-w-0 flex-1 text-left text-[15px] hover:underline"
              >
                <span className="font-medium">{topic.name}</span>
                <span className="block text-xs text-stone">{postsText(topic.postCount)}</span>
              </button>
              <MoveButtons
                name={topic.name}
                index={i}
                count={topics.length}
                onMove={(by) => move(i, by)}
              />
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <TopicDialog
          topic={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            showToast(message);
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

function TopicDialog({
  topic,
  onClose,
  onSaved,
}: {
  topic: Topic | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(topic?.name ?? "");
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cleanName = name.trim();

  async function run(step: () => Promise<void>, message: string) {
    setBusy(true);
    setError(null);
    try {
      await step();
      onSaved(message);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  if (topic && removing) {
    return (
      <Dialog
        title={`Delete ${topic.name}?`}
        onClose={onClose}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRemoving(false)}>
              Back
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => run(() => deleteTopic(topic.id), `Deleted ${topic.name}.`)}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-stone">
          {topic.postCount
            ? `It comes off ${postsText(topic.postCount)} straight away. The posts stay on the site.`
            : "No posts use it."}
        </p>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      </Dialog>
    );
  }

  return (
    <Dialog
      title={topic ? `Change ${topic.name}` : "New topic"}
      onClose={onClose}
      footer={
        <>
          {topic && (
            <Button
              variant="ghost"
              className="mr-auto text-danger hover:text-danger"
              disabled={busy}
              onClick={() => setRemoving(true)}
            >
              Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !cleanName || cleanName === topic?.name}
            onClick={() => run(() => saveTopic(topic?.id ?? null, cleanName), `${cleanName} is saved.`)}
          >
            {topic ? "Save" : "Add topic"}
          </Button>
        </>
      }
    >
      <Field
        label="Name"
        hint={
          topic
            ? "The address of its filtered list changes too, so links shared before stop filtering."
            : "For example, Data protection."
        }
      >
        <input
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
