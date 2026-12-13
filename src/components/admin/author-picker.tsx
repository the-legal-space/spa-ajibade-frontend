"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { listPeople } from "@/lib/admin/directory";
import type { FieldRef } from "@/lib/admin/fields";
import {
  addGuestAuthor,
  listGuestAuthors,
  type CoAuthor,
  type GuestAuthor,
} from "@/lib/admin/posts";
import { MediaRow, type PickedFile } from "@/components/admin/media-picker";
import {
  Button,
  Dialog,
  Field,
  LoadState,
  SearchBox,
  Segmented,
  errorText,
  inputClass,
  useAsync,
} from "@/components/admin/ui";

export type Byline = CoAuthor;
type Refs = Record<string, FieldRef>;

export function bylineText(byline: Byline, refs: Refs) {
  if (byline.person) return refs[byline.person]?.name ?? "…";
  return byline.name ?? "The firm";
}

/** Who wrote it, and who helped. */
export function AuthorRows({
  author,
  coAuthors,
  refs,
  onAuthor,
  onCoAuthors,
}: {
  author: Byline;
  coAuthors: CoAuthor[];
  refs: Refs;
  onAuthor: (byline: Byline, refs: Refs) => void;
  onCoAuthors: (list: CoAuthor[], refs: Refs) => void;
}) {
  const [picking, setPicking] = useState<"author" | "co" | null>(null);
  return (
    <>
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>Author</span>
        <button
          type="button"
          onClick={() => setPicking("author")}
          className="truncate text-right underline hover:opacity-70"
        >
          {bylineText(author, refs)}
        </button>
      </div>
      {coAuthors.map((person, i) => (
        <div
          key={i}
          className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
        >
          <span className="text-stone">With</span>
          <span className="flex min-w-0 items-center gap-1">
            <span className="truncate">{bylineText(person, refs)}</span>
            <button
              type="button"
              onClick={() =>
                onCoAuthors(
                  coAuthors.filter((_, x) => x !== i),
                  refs,
                )
              }
              aria-label={`Remove ${bylineText(person, refs)}`}
              className="rounded-md p-0.5 text-stone hover:bg-black/[0.05]"
            >
              <X className="size-3.5" />
            </button>
          </span>
        </div>
      ))}
      {coAuthors.length < 8 && (
        <button
          type="button"
          onClick={() => setPicking("co")}
          className="block w-full px-4 py-2.5 text-left text-sm text-stone hover:bg-black/[0.02] hover:text-ink"
        >
          + Add a co-author
        </button>
      )}
      {picking && (
        <AuthorDialog
          firm={picking === "author"}
          onClose={() => setPicking(null)}
          onPick={(byline, name) => {
            const next = byline.person
              ? { ...refs, [byline.person]: { name } }
              : refs;
            if (picking === "author") onAuthor(byline, next);
            else onCoAuthors([...coAuthors, byline], next);
            setPicking(null);
          }}
        />
      )}
    </>
  );
}

function AuthorDialog({
  firm,
  onClose,
  onPick,
}: {
  /** The firm itself can be the author, but not a co-author. */
  firm: boolean;
  onClose: () => void;
  onPick: (byline: Byline, name: string) => void;
}) {
  const [tab, setTab] = useState<"people" | "guest">("people");
  const [q, setQ] = useState("");
  const people = useAsync(listPeople, [], "people-options");
  const guests = useAsync(listGuestAuthors, [], "guest-authors");
  const [adding, setAdding] = useState(false);
  const needle = q.trim().toLowerCase();
  const list = tab === "people" ? people : guests;

  const pickGuest = (guest: GuestAuthor) =>
    onPick({ person: null, name: guest.name, photo: guest.photo }, guest.name);

  if (adding) {
    return (
      <NewGuestDialog
        name={q}
        onClose={() => setAdding(false)}
        onAdded={pickGuest}
      />
    );
  }

  const row =
    "flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2 text-left text-[15px] hover:bg-black/[0.05]";
  return (
    <Dialog title="Who wrote it?" onClose={onClose} wide>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "people", label: "Our people" },
            { value: "guest", label: "Guest or former staff" },
          ]}
        />
        {firm && (
          <Button
            className="h-9 text-sm"
            onClick={() =>
              onPick({ person: null, name: null, photo: null }, "The firm")
            }
          >
            The firm
          </Button>
        )}
      </div>
      <div className="mt-4">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name" />
      </div>
      <LoadState
        loading={list.loading && !list.data}
        error={list.error}
        onRetry={list.reload}
        label="names"
      />
      <div className="mt-3 max-h-[42vh] overflow-y-auto">
        {tab === "people" &&
          people.data
            ?.filter((p) => p.name.toLowerCase().includes(needle))
            .map((p) => (
              <button
                key={p.id}
                type="button"
                className={row}
                onClick={() =>
                  onPick({ person: p.id, name: null, photo: null }, p.name)
                }
              >
                <span className="truncate">{p.name}</span>
                <span className="shrink-0 text-xs text-stone">{p.role}</span>
              </button>
            ))}
        {tab === "guest" &&
          guests.data
            ?.filter((g) => g.name.toLowerCase().includes(needle))
            .map((g) => (
              <button
                key={g.id}
                type="button"
                className={row}
                onClick={() => pickGuest(g)}
              >
                <span className="truncate">{g.name}</span>
                <span className="shrink-0 text-xs text-stone">
                  {g.organisation}
                </span>
              </button>
            ))}
      </div>
      {tab === "guest" && (
        <Button className="mt-3" onClick={() => setAdding(true)}>
          Add a new guest author
        </Button>
      )}
    </Dialog>
  );
}

export function NewGuestDialog({
  name: startName = "",
  onClose,
  onAdded,
}: {
  name?: string;
  onClose: () => void;
  onAdded: (guest: GuestAuthor) => void;
}) {
  const [name, setName] = useState(startName);
  const [organisation, setOrganisation] = useState("");
  const [photo, setPhoto] = useState<PickedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      onAdded(
        await addGuestAuthor({
          name: name.trim(),
          organisation: organisation.trim() || null,
          photo: photo?.id ?? null,
        }),
      );
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="New guest author"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !name.trim()}
            onClick={add}
          >
            Add author
          </Button>
        </>
      }
    >
      <Field label="Name, as it should show on the post">
        <input
          autoFocus
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Where they're from (optional)">
        <input
          maxLength={160}
          value={organisation}
          onChange={(e) => setOrganisation(e.target.value)}
          className={inputClass}
        />
      </Field>
      <div className="mt-4 rounded-xl border border-black/10">
        <MediaRow label="Photo (optional)" value={photo} onChange={setPhoto} />
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
