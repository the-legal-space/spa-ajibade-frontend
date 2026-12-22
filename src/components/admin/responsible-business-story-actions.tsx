"use client";

import { useState } from "react";
import { listPickOptions, type PickOption } from "@/lib/admin/pick-options";
import {
  listMoveCandidates,
  moveInsightToStory,
  tagStories,
  type MoveCandidate,
} from "@/lib/admin/responsible-business-actions";
import {
  Button,
  Dialog,
  Field,
  LoadState,
  errorText,
  inputClass,
  useAsync,
} from "@/components/admin/ui";

export function TagStoriesDialog({
  ids,
  onClose,
  onDone,
}: {
  ids: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [kind, setKind] = useState<"cause" | "partner">("cause");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(async () => {
    const [causes, partners] = await Promise.all([
      listPickOptions("causes"),
      listPickOptions("partners"),
    ]);
    return { causes, partners };
  }, []);
  const options =
    kind === "cause" ? (data?.causes ?? []) : (data?.partners ?? []);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await tagStories(
        ids,
        kind === "cause" ? { cause: value } : { partner: value },
      );
      onDone();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={`Tag ${ids.length} ${ids.length === 1 ? "story" : "stories"}`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !value} onClick={save}>
            Tag stories
          </Button>
        </>
      }
    >
      <Field label="Tag with">
        <div className="flex gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={kind === "cause"}
              onChange={() => {
                setKind("cause");
                setValue("");
              }}
            />
            Cause
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              checked={kind === "partner"}
              onChange={() => {
                setKind("partner");
                setValue("");
              }}
            />
            Partner
          </label>
        </div>
      </Field>
      <LoadState
        loading={loading}
        error={loadError}
        onRetry={reload}
        label="tag options"
      />
      {data && (
        <Field label={kind === "cause" ? "Cause" : "Partner"}>
          <select
            value={value}
            onChange={(event) => setValue(event.target.value)}
            className={inputClass}
          >
            <option value="">Choose one</option>
            {options.map((option: PickOption) => (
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

export function MoveCandidatesDialog({
  onClose,
  onDone,
}: {
  onClose: () => void;
  onDone: () => void;
}) {
  const [moving, setMoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useAsync(listMoveCandidates, []);

  async function move(candidate: MoveCandidate) {
    setMoving(candidate.id);
    setError(null);
    try {
      await moveInsightToStory(candidate.id);
      onDone();
    } catch (err) {
      setError(errorText(err));
      setMoving(null);
    }
  }

  return (
    <Dialog title="Move posts from Insights" onClose={onClose} wide>
      <p className="text-sm text-stone">
        Choose an old Insights post to turn into a Responsible Business story.
      </p>
      <LoadState
        loading={loading}
        error={loadError}
        onRetry={reload}
        label="move candidates"
      />
      {data && (
        <ul className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
          {data.map((candidate) => (
            <li
              key={candidate.id}
              className="flex items-center gap-4 px-4 py-3"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{candidate.title}</span>
                {candidate.summary && (
                  <span className="block text-sm text-stone">
                    {candidate.summary}
                  </span>
                )}
              </span>
              <Button disabled={!!moving} onClick={() => move(candidate)}>
                {moving === candidate.id ? "Moving…" : "Move"}
              </Button>
            </li>
          ))}
          {!data.length && (
            <li className="px-4 py-8 text-center text-sm text-stone">
              No posts can be moved.
            </li>
          )}
        </ul>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
