"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import {
  deleteCategory,
  listCategories,
  orderCategories,
  saveCategory,
  type Category,
} from "@/lib/admin/posts";
import {
  Button,
  Dialog,
  Field,
  LoadState,
  ToggleRow,
  errorText,
  inputClass,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

/** The categories posts are filed under. They make the Insights menu and the tabs on the Insights page. */
export function CategoriesView() {
  const { data, setData, error, loading, reload } = useAsync(
    listCategories,
    [],
    "categories",
  );
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [toast, showToast] = useToast();
  const categories = data ?? [];

  async function move(from: number, by: number) {
    const next = [...categories];
    const [item] = next.splice(from, 1);
    next.splice(from + by, 0, item!);
    setData(next);
    try {
      await orderCategories(next.map((c) => c.id));
    } catch (err) {
      showToast(errorText(err));
      reload();
    }
  }

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-sm text-stone">
          This is the order in the Insights menu and on the Insights page.
          Changes are live straight away.
        </p>
        <Button className="shrink-0" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden /> New category
        </Button>
      </div>
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="categories"
      />
      {data && (
        <ul className="divide-y divide-black/[0.06] rounded-2xl border border-[#eceef2] bg-white">
          {categories.map((category, i) => (
            <li key={category.id} className="flex items-center gap-4 px-5 py-3">
              <button
                type="button"
                onClick={() => setEditing(category)}
                className="min-w-0 flex-1 text-left text-[15px] hover:underline"
              >
                <span className="font-medium">{category.name}</span>
                <span className="block truncate text-xs text-stone">
                  {category.postCount}{" "}
                  {category.postCount === 1 ? "post" : "posts"}
                  {category.showInMenu ? "" : " · not in the menu"}
                  {category.description ? ` · ${category.description}` : ""}
                </span>
              </button>
              <MoveButtons
                name={category.name}
                index={i}
                count={categories.length}
                onMove={(by) => move(i, by)}
              />
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <CategoryDialog
          category={editing === "new" ? null : editing}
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

/** Up and down arrows for one row of a list that can be put in order. */
export function MoveButtons({
  name,
  index,
  count,
  onMove,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (by: number) => void;
}) {
  const style =
    "rounded-md p-1 text-stone hover:bg-[#eaecf0] disabled:opacity-30";
  return (
    <>
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        aria-label={`Move ${name} up`}
        className={style}
      >
        <ArrowUp className="size-4" />
      </button>
      <button
        type="button"
        disabled={index === count - 1}
        onClick={() => onMove(1)}
        aria-label={`Move ${name} down`}
        className={style}
      >
        <ArrowDown className="size-4" />
      </button>
    </>
  );
}

function CategoryDialog({
  category,
  onClose,
  onSaved,
}: {
  category: Category | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [description, setDescription] = useState(category?.description ?? "");
  const [showInMenu, setShowInMenu] = useState(category?.showInMenu ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const input = {
    name: name.trim(),
    description: description.trim() || null,
    showInMenu,
  };
  const inUse = !!category?.postCount;
  return (
    <Dialog
      title={category ? `Change ${category.name}` : "New category"}
      onClose={onClose}
      footer={
        <>
          {category && !category.system && (
            <Button
              variant="ghost"
              className="mr-auto text-danger hover:text-danger"
              disabled={busy || inUse}
              onClick={() =>
                run(
                  () => deleteCategory(category.id),
                  `Removed ${category.name}.`,
                )
              }
            >
              Remove
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !input.name}
            onClick={() =>
              run(
                () => saveCategory(category?.id ?? null, input),
                `${input.name} is live.`,
              )
            }
          >
            {category ? "Save" : "Add category"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input
          autoFocus
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Description" hint="Shown at the top of its page.">
        <textarea
          rows={2}
          maxLength={300}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className={textareaClass}
        />
      </Field>
      <div className="mt-4 rounded-xl border border-[#e4e7ec]">
        <ToggleRow
          label="Show in the Insights menu"
          checked={showInMenu}
          onChange={setShowInMenu}
        />
      </div>
      {category && !category.system && inUse && (
        <p className="mt-3 text-xs text-stone">
          To remove it, first move its {category.postCount} posts: tick them in
          All posts and choose Change category.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
