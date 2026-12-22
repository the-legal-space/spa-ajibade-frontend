"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  actionMeaning,
  fromLagosInput,
  readFields,
  rowTitle,
  splitLink,
  toLagosInput,
  writeFields,
  type FieldRef,
  type SectionField,
} from "@/lib/admin/fields";
import {
  listPickOptions,
  nameOptions,
  type PickOption,
} from "@/lib/admin/pick-options";
import { CmsIcon } from "@/components/ui/icon";
import { LegalBlocksField } from "@/components/admin/legal-blocks-field";
import { LinkInput } from "@/components/admin/link-picker";
import { MediaPickDialog, MediaRow } from "@/components/admin/media-picker";
import { RichText } from "@/components/admin/rich-text";
import {
  Button,
  Dialog,
  Field,
  LoadState,
  SearchBox,
  ToggleRow,
  inputClass,
  textareaClass,
  useAsync,
} from "@/components/admin/ui";

type Change = Pick<SectionField, "value"> & Partial<SectionField>;
type Props = { field: SectionField; onChange: (change: Change) => void };

const ICONS = [
  "award",
  "shield-plus",
  "shield-check",
  "handshake",
  "folder-lock",
  "eye",
  "gavel",
  "scale",
  "users",
  "target",
];

/** The right control for any field: a text box, a switch, a picker, an ordered list… */
export function FieldInput({ field, onChange }: Props) {
  const set = (value: string) => onChange({ value });

  switch (field.type) {
    case "toggle":
      return (
        <div className="rounded-xl border border-[#e4e7ec]">
          <ToggleRow
            label={field.label}
            hint={field.hint}
            checked={field.value === "yes"}
            onChange={(on) => set(on ? "yes" : "no")}
          />
        </div>
      );
    case "rich":
      return (
        <Group field={field}>
          <RichText label={field.label} value={field.value} onChange={set} />
        </Group>
      );
    case "link":
      return <LinkFields field={field} onChange={onChange} />;
    case "image":
    case "document":
    case "video":
      return <FileField field={field} onChange={onChange} />;
    case "images":
      return <ImagesField field={field} onChange={onChange} />;
    case "pick":
      return <PickField field={field} onChange={onChange} />;
    case "rows":
      return <RowsField field={field} onChange={onChange} />;
    case "blocks":
      return <LegalBlocksField field={field} onChange={onChange} />;
    case "icon":
      return <IconField field={field} onChange={onChange} />;
  }

  return (
    <Field
      label={field.label}
      hint={field.hint ?? (field.type === "list" ? "One per line." : undefined)}
    >
      <PlainInput field={field} onChange={onChange} />
      <Counter field={field} />
    </Field>
  );
}

function PlainInput({ field, onChange }: Props) {
  const set = (value: string) => onChange({ value });
  if (field.type === "long" || field.type === "list") {
    return (
      <textarea
        rows={4}
        value={field.value}
        onChange={(e) => set(e.target.value)}
        className={textareaClass}
      />
    );
  }
  if (field.type === "choice") {
    return (
      <select
        value={field.value}
        onChange={(e) => set(e.target.value)}
        className={inputClass}
      >
        {!field.value && <option value="">Choose one</option>}
        {field.options?.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "datetime") {
    return (
      <input
        type="datetime-local"
        value={toLagosInput(field.value)}
        onChange={(e) => set(fromLagosInput(e.target.value))}
        className={inputClass}
      />
    );
  }
  return (
    <input
      type={
        field.type === "number" || field.type === "date" ? field.type : "text"
      }
      value={field.value}
      onChange={(e) => set(e.target.value)}
      className={inputClass}
    />
  );
}

function Counter({ field }: { field: SectionField }) {
  if (!field.max) return null;
  const over = field.value.length > field.max;
  return (
    <span
      className={cn(
        "mt-1 block text-right text-xs",
        over ? "text-danger" : "text-stone",
      )}
    >
      {field.value.length} / {field.max}
    </span>
  );
}

/** Like Field, for controls with buttons inside (a label would press the first one). */
function Group({
  field,
  children,
}: {
  field: Pick<SectionField, "label" | "hint">;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-4 first:mt-0" role="group" aria-label={field.label}>
      <span className="block text-sm font-medium">{field.label}</span>
      <div className="mt-1.5">{children}</div>
      {field.hint && (
        <span className="mt-1 block text-xs text-stone">{field.hint}</span>
      )}
    </div>
  );
}

function LinkFields({ field, onChange }: Props) {
  const { label, href } = splitLink(field.value);
  const set = (nextLabel: string, nextHref: string) =>
    onChange({
      value: nextLabel || nextHref ? `${nextLabel} → ${nextHref}` : "",
    });
  return (
    <Group field={field}>
      <input
        value={label}
        onChange={(e) => set(e.target.value, href)}
        placeholder="What the button says"
        aria-label={`${field.label}: text`}
        className={cn(inputClass, "mb-2")}
      />
      <LinkInput
        label={`${field.label}: where it goes`}
        value={href}
        onChange={(next) => set(label, next)}
      />
      {actionMeaning(href) && (
        <p className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-[#eef4ff] px-3 py-2 text-[13px] text-[#1d4f91]">
          <span aria-hidden>→</span> {actionMeaning(href)}. It isn&apos;t a page address, so leave it as it is unless the button should do something else.
        </p>
      )}
      {label && !href && (
        <p className="mt-1 text-xs text-danger">Pick where it goes.</p>
      )}
    </Group>
  );
}

const FILE_KIND = { image: "image", document: "pdf", video: "video" } as const;

function FileField({ field, onChange }: Props) {
  const kind = FILE_KIND[field.type as keyof typeof FILE_KIND];
  const ref = field.refs?.[field.value];
  // Sample pages hold the file's name instead of its id.
  const name = ref?.name ?? field.value.split(" · ")[0] ?? "";
  return (
    <div className="mt-4 first:mt-0">
      <div className="overflow-hidden rounded-xl border border-[#e4e7ec]">
        <MediaRow
          label={field.label}
          hint={field.hint}
          kind={kind}
          value={
            field.value
              ? { id: field.value, name, url: ref?.url ?? field.src ?? null }
              : null
          }
          onChange={(file) =>
            onChange({
              value: file?.id ?? "",
              src: file?.url ?? undefined,
              refs: file
                ? { ...field.refs, [file.id]: refOf(file) }
                : field.refs,
            })
          }
        />
      </div>
    </div>
  );
}

const refOf = (file: { name: string; url: string | null }): FieldRef => ({
  name: file.name,
  url: file.url ?? undefined,
});

const moved = <T,>(list: T[], from: number, by: number) => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(from + by, 0, item!);
  return next;
};

/** Up, down and remove, for one item of an ordered list. */
function ItemButtons({
  index,
  count,
  name,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  name: string;
  onMove: (by: number) => void;
  /** Left out when the list's items can't be removed. */
  onRemove?: () => void;
}) {
  const button =
    "rounded-md p-1 text-stone hover:bg-[#eaecf0] hover:text-ink disabled:opacity-30";
  return (
    <span className="flex shrink-0">
      {count > 1 && (
        <>
          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(-1)}
            aria-label={`Move ${name} up`}
            className={button}
          >
            <ArrowUp className="size-4" />
          </button>
          <button
            type="button"
            disabled={index === count - 1}
            onClick={() => onMove(1)}
            aria-label={`Move ${name} down`}
            className={button}
          >
            <ArrowDown className="size-4" />
          </button>
        </>
      )}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className={button}
        >
          <X className="size-4" />
        </button>
      )}
    </span>
  );
}

function ImagesField({ field, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const ids = JSON.parse(field.value || "[]") as string[];
  const set = (next: string[], refs = field.refs) =>
    onChange({ value: JSON.stringify(next), refs });
  return (
    <Group field={field}>
      <ul className="divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
        {ids.map((id, i) => {
          const ref = field.refs?.[id];
          return (
            <li key={`${id}-${i}`} className="flex items-center gap-3 p-2">
              <span
                className="h-10 w-14 shrink-0 rounded-md bg-[#eaecf0] bg-cover bg-center"
                style={
                  ref?.url
                    ? { backgroundImage: `url("${ref.url}")` }
                    : undefined
                }
              />
              <span className="min-w-0 flex-1 truncate text-sm">
                {ref?.name ?? "Picture"}
              </span>
              <ItemButtons
                index={i}
                count={ids.length}
                name={ref?.name ?? "picture"}
                onMove={(by) => set(moved(ids, i, by))}
                onRemove={() => set(ids.filter((_, x) => x !== i))}
              />
            </li>
          );
        })}
        <li className="p-2">
          <AddButton
            label="Add a picture"
            full={!!field.limit && ids.length >= field.limit}
            limit={field.limit}
            onClick={() => setAdding(true)}
          />
        </li>
      </ul>
      {adding && (
        <MediaPickDialog
          kind="image"
          onClose={() => setAdding(false)}
          onPick={(file) => {
            set([...ids, file.id], { ...field.refs, [file.id]: refOf(file) });
            setAdding(false);
          }}
        />
      )}
    </Group>
  );
}

function AddButton({
  label,
  full,
  limit,
  onClick,
}: {
  label: string;
  full: boolean;
  limit?: number;
  onClick: () => void;
}) {
  if (full) {
    return (
      <p className="px-2 py-1 text-xs text-stone">
        That&apos;s the most it can show ({limit}). Remove one to add another.
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium hover:bg-[#eaecf0]"
    >
      <Plus className="size-4" aria-hidden /> {label}
    </button>
  );
}

function pickedIds(field: SectionField): string[] {
  if (!field.single) return JSON.parse(field.value || "[]");
  return field.value ? [field.value] : [];
}

/** People, areas, posts and so on, chosen from a list and put in order. */
export function PickField({ field, onChange }: Props) {
  const [picking, setPicking] = useState(false);
  const from = field.from!;
  const ids = pickedIds(field);
  const { data: options } = useAsync(
    () => nameOptions(from, ids),
    [from, ids.join()],
  );
  const nameOf = (id: string) =>
    options?.find((o) => o.id === id)?.name ??
    field.refs?.[id]?.name ??
    (options ? "Not on the site any more" : "…");

  function set(next: string[], seen: PickOption[] = options ?? []) {
    const refs = { ...field.refs };
    for (const option of seen) {
      if (next.includes(option.id)) {
        refs[option.id] = { ...refs[option.id], name: option.name };
      }
    }
    onChange({
      value: field.single ? (next[0] ?? "") : JSON.stringify(next),
      refs,
    });
  }

  const full = !field.single && !!field.limit && ids.length >= field.limit;
  return (
    <Group field={field}>
      <ul className="divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
        {ids.map((id, i) => (
          <li
            key={id}
            className="flex items-center gap-3 py-2 pl-4 pr-2 text-[15px]"
          >
            <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
            <ItemButtons
              index={i}
              count={ids.length}
              name={nameOf(id)}
              onMove={(by) => set(moved(ids, i, by))}
              onRemove={() => set(ids.filter((x) => x !== id))}
            />
          </li>
        ))}
        <li className="p-2">
          <AddButton
            label={
              ids.length
                ? field.single
                  ? "Change"
                  : "Add or change"
                : "Choose"
            }
            full={full && !picking}
            limit={field.limit}
            onClick={() => setPicking(true)}
          />
        </li>
      </ul>
      {picking && (
        <PickDialog
          field={field}
          chosen={ids}
          onClose={() => setPicking(false)}
          onDone={(next, seen) => {
            set(next, seen);
            setPicking(false);
          }}
        />
      )}
    </Group>
  );
}

function PickDialog({
  field,
  chosen,
  onClose,
  onDone,
}: {
  field: SectionField;
  chosen: string[];
  onClose: () => void;
  onDone: (ids: string[], seen: PickOption[]) => void;
}) {
  const from = field.from!;
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  // Posts are searched on the server; every other list is short enough to filter here.
  const search = from === "posts" ? q : "";
  const { data, error, loading, reload } = useAsync(
    () => listPickOptions(from, search),
    [from, search],
  );
  const [ids, setIds] = useState(chosen);
  const [seen, setSeen] = useState<PickOption[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => setQ(typed.trim()), 250);
    return () => clearTimeout(timer);
  }, [typed]);
  useEffect(() => {
    if (data) setSeen((old) => [...old, ...data]);
  }, [data]);
  const needle = typed.trim().toLowerCase();
  const shown = (data ?? []).filter(
    (o) =>
      from === "posts" ||
      `${o.name} ${o.hint ?? ""}`.toLowerCase().includes(needle),
  );
  const full = !!field.limit && ids.length >= field.limit;

  return (
    <Dialog
      title={field.label}
      onClose={onClose}
      wide
      footer={
        field.single ? undefined : (
          <>
            <span className="mr-auto self-center text-sm text-stone">
              {ids.length}
              {field.limit ? ` of ${field.limit}` : ""} chosen
            </span>
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => onDone(ids, seen)}>
              Done
            </Button>
          </>
        )
      }
    >
      <SearchBox value={typed} onChange={setTyped} placeholder="Search" />
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="the list"
      />
      {data && !shown.length && (
        <p className="mt-4 text-sm text-stone">
          {needle
            ? `Nothing matches “${typed}”.`
            : "Nothing to choose from yet."}
        </p>
      )}
      <div className="mt-3 max-h-[46vh] overflow-y-auto">
        {shown.map((option) => {
          const on = ids.includes(option.id);
          return (
            <label
              key={option.id}
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-2 text-[15px]",
                !on && full && !field.single
                  ? "cursor-not-allowed opacity-40"
                  : "cursor-pointer hover:bg-[#eaecf0]",
              )}
            >
              <input
                type={field.single ? "radio" : "checkbox"}
                checked={on}
                disabled={!on && full && !field.single}
                onChange={() => {
                  if (field.single) onDone([option.id], seen);
                  else if (on) setIds(ids.filter((id) => id !== option.id));
                  else setIds([...ids, option.id]);
                }}
                className="size-4 shrink-0 accent-[#1464f4]"
              />
              <span className="min-w-0 flex-1 truncate">{option.name}</span>
              <span className="shrink-0 text-xs text-stone">
                {option.draft ? "Draft" : option.hint}
              </span>
            </label>
          );
        })}
      </div>
    </Dialog>
  );
}

/** Repeated groups of fields, such as agenda items. One row is open at a time. */
function RowsField({ field, onChange }: Props) {
  const rows = JSON.parse(field.value || "[]") as Record<string, unknown>[];
  const [open, setOpen] = useState<number | null>(null);
  const name = field.rowName ?? "item";
  const columns = field.columns ?? [];
  const set = (next: typeof rows, refs = field.refs) =>
    onChange({ value: JSON.stringify(next), refs });

  function add() {
    const blank: Record<string, unknown> = {};
    for (const column of columns) {
      if (column.fallback !== undefined) blank[column.key] = column.fallback;
      else if (column.type === "toggle") blank[column.key] = false;
      else blank[column.key] = column.required ? "" : null;
    }
    set([...rows, blank]);
    setOpen(rows.length);
  }

  return (
    <Group field={field}>
      <ul className="divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
        {rows.map((row, i) => {
          const title = rowTitle(field, row);
          return (
            <li key={i}>
              <div className="flex items-center gap-3 py-2 pl-4 pr-2 text-[15px]">
                <button
                  type="button"
                  aria-expanded={open === i}
                  onClick={() => setOpen(open === i ? null : i)}
                  className="min-w-0 flex-1 truncate text-left hover:underline"
                >
                  {title}
                </button>
                <ItemButtons
                  index={i}
                  count={rows.length}
                  name={title}
                  onMove={(by) => {
                    set(moved(rows, i, by));
                    setOpen(null);
                  }}
                  onRemove={
                    field.fixed
                      ? undefined
                      : () => {
                          set(rows.filter((_, x) => x !== i));
                          setOpen(null);
                        }
                  }
                />
              </div>
              {open === i && (
                <div className="space-y-4 bg-[#f9fafb] p-4">
                  {readFields(columns, row, field.refs ?? {}).map((cell) => (
                    <FieldInput
                      key={cell.key}
                      field={cell}
                      onChange={(change) => {
                        const next = structuredClone(rows);
                        writeFields(next[i]!, [{ ...cell, ...change }]);
                        set(next, { ...field.refs, ...change.refs });
                      }}
                    />
                  ))}
                </div>
              )}
            </li>
          );
        })}
        {!field.fixed && (
          <li className="p-2">
            <AddButton
              label={`Add ${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`}
              full={!!field.limit && rows.length >= field.limit}
              limit={field.limit}
              onClick={add}
            />
          </li>
        )}
      </ul>
    </Group>
  );
}

function IconField({ field, onChange }: Props) {
  return (
    <Group field={field}>
      <div className="flex flex-wrap gap-1.5">
        {ICONS.map((icon) => (
          <button
            key={icon}
            type="button"
            title={icon.replace("-", " ")}
            aria-label={icon.replace("-", " ")}
            aria-pressed={field.value === icon}
            onClick={() => onChange({ value: icon })}
            className={cn(
              "rounded-lg border p-2",
              field.value === icon
                ? "border-ink bg-[#f2f4f7]"
                : "border-[#e4e7ec] hover:border-black/30",
            )}
          >
            <CmsIcon name={icon} className="size-5" />
          </button>
        ))}
      </div>
    </Group>
  );
}

/** A list of fields as a form. */
export function FieldList({
  fields,
  onChange,
}: {
  fields: SectionField[];
  onChange: (fields: SectionField[]) => void;
}) {
  return (
    <div className="space-y-5">
      {fields.map((field) => (
        <FieldInput
          key={field.key}
          field={field}
          onChange={(change) =>
            onChange(
              fields.map((f) =>
                f.key === field.key ? { ...f, ...change } : f,
              ),
            )
          }
        />
      ))}
    </div>
  );
}
