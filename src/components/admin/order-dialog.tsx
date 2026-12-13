"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button, Dialog, errorText } from "@/components/admin/ui";

type Item = { id: string; name: string; hint?: string };

/** Puts a list in order: drag a row, or use its arrows. */
export function OrderDialog({
  title,
  items,
  onClose,
  onSave,
}: {
  title: string;
  items: Item[];
  onClose: () => void;
  onSave: (ids: string[]) => Promise<void>;
}) {
  const [list, setList] = useState(items);
  const [dragged, setDragged] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const changed = list.some((item, i) => item.id !== items[i]?.id);

  function move(from: number, to: number) {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    setList(next);
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(list.map((item) => item.id));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  const button =
    "rounded-md p-1 text-stone hover:bg-black/[0.05] hover:text-ink disabled:opacity-30";
  return (
    <Dialog
      title={title}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || !changed} onClick={save}>
            Save the order
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">
        Drag a row, or use the arrows. The site changes as soon as you save.
      </p>
      <ol className="mt-3 max-h-[52vh] divide-y divide-black/[0.06] overflow-y-auto rounded-xl border border-black/10">
        {list.map((item, i) => (
          <li
            key={item.id}
            draggable
            onDragStart={() => setDragged(i)}
            onDragOver={(e) => {
              e.preventDefault();
              if (dragged === null || dragged === i) return;
              move(dragged, i);
              setDragged(i);
            }}
            onDragEnd={() => setDragged(null)}
            className={`flex cursor-grab items-center gap-3 px-4 py-2 text-[15px] ${dragged === i ? "bg-black/[0.05]" : "bg-white"}`}
          >
            <span className="min-w-0 flex-1 truncate">{item.name}</span>
            <span className="text-xs text-stone">{item.hint}</span>
            <button
              type="button"
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
              aria-label={`Move ${item.name} up`}
              className={button}
            >
              <ArrowUp className="size-4" />
            </button>
            <button
              type="button"
              disabled={i === list.length - 1}
              onClick={() => move(i, i + 1)}
              aria-label={`Move ${item.name} down`}
              className={button}
            >
              <ArrowDown className="size-4" />
            </button>
          </li>
        ))}
      </ol>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
