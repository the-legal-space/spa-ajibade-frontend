"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import type { SectionField } from "@/lib/admin/fields";
import type { LegalPart } from "@/lib/admin/legal-blocks";
import { FieldInput } from "@/components/admin/field-input";
import { RichText } from "@/components/admin/rich-text";
import { Field, inputClass } from "@/components/admin/ui";

type Table = Extract<LegalPart, { kind: "table" }>;

const NEW_PARTS: [label: string, part: () => LegalPart][] = [
  ["Text", () => ({ kind: "text", html: "" })],
  ["Clause", () => ({ kind: "clause", heading: "", html: "" })],
  [
    "Table",
    () => ({ kind: "table", columns: ["First", "Second"], rows: [["", ""]] }),
  ],
];
const NAMES = { text: "Text", clause: "Clause", table: "Table" };

/** A section of a legal page: text, numbered clauses and tables, in order. */
export function LegalBlocksField({
  field,
  onChange,
}: {
  field: SectionField;
  onChange: (change: { value: string }) => void;
}) {
  const parts = JSON.parse(field.value || "[]") as LegalPart[];
  const set = (next: LegalPart[]) => onChange({ value: JSON.stringify(next) });
  const change = (index: number, part: LegalPart) =>
    set(parts.map((old, i) => (i === index ? part : old)));
  function move(index: number, by: number) {
    const next = [...parts];
    const [part] = next.splice(index, 1);
    next.splice(index + by, 0, part!);
    set(next);
  }

  return (
    <div className="space-y-4">
      {parts.map((part, i) => (
        <section
          key={`${parts.length}-${i}`}
          className="rounded-xl border border-black/10 p-3"
        >
          <header className="mb-2 flex items-center text-sm font-medium">
            <span className="flex-1">{NAMES[part.kind]}</span>
            <PartButton
              label="Move up"
              icon={ArrowUp}
              disabled={i === 0}
              onClick={() => move(i, -1)}
            />
            <PartButton
              label="Move down"
              icon={ArrowDown}
              disabled={i === parts.length - 1}
              onClick={() => move(i, 1)}
            />
            <PartButton
              label={`Remove this ${NAMES[part.kind].toLowerCase()}`}
              icon={X}
              onClick={() => set(parts.filter((_, x) => x !== i))}
            />
          </header>
          {part.kind === "clause" && (
            <input
              value={part.heading}
              maxLength={200}
              placeholder="Clause heading (optional)"
              aria-label="Clause heading"
              onChange={(e) => change(i, { ...part, heading: e.target.value })}
              className={`${inputClass} mb-2`}
            />
          )}
          {part.kind === "table" ? (
            <TableEditor table={part} onChange={(next) => change(i, next)} />
          ) : (
            <RichText
              label={NAMES[part.kind]}
              value={part.html}
              onChange={(html) => change(i, { ...part, html })}
            />
          )}
        </section>
      ))}
      <div className="flex flex-wrap gap-1">
        {NEW_PARTS.map(([label, make]) => (
          <button
            key={label}
            type="button"
            onClick={() => set([...parts, make()])}
            className="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium hover:bg-black/[0.05]"
          >
            <Plus className="size-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PartButton({
  label,
  icon: Icon,
  ...props
}: {
  label: string;
  icon: typeof X;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className="rounded-md p-1 text-stone hover:bg-black/[0.05] hover:text-ink disabled:opacity-30"
    >
      <Icon className="size-4" />
    </button>
  );
}

const MOST_COLUMNS = 6;

/** The table's column names, then its rows. Each row opens to show its cells. */
function TableEditor({
  table,
  onChange,
}: {
  table: Table;
  onChange: (table: Table) => void;
}) {
  const { columns, rows } = table;
  const keys = columns.map((_, i) => `c${i}`);
  const rowsField: SectionField = {
    key: "rows",
    label: "Rows",
    type: "rows",
    rowName: "row",
    limit: 200,
    columns: columns.map((name, i) => ({
      key: `c${i}`,
      label: name || `Column ${i + 1}`,
      type: "rich",
      required: true,
    })),
    value: JSON.stringify(
      rows.map((row) =>
        Object.fromEntries(keys.map((key, i) => [key, row[i] ?? ""])),
      ),
    ),
  };

  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        {columns.map((name, i) => (
          <Field key={i} label={`Column ${i + 1}`}>
            <span className="flex items-center gap-1">
              <input
                value={name}
                maxLength={100}
                onChange={(e) =>
                  onChange({
                    ...table,
                    columns: columns.map((old, x) =>
                      x === i ? e.target.value : old,
                    ),
                  })
                }
                className={inputClass}
              />
              {columns.length > 1 && (
                <PartButton
                  label={`Remove column ${i + 1}`}
                  icon={X}
                  onClick={() =>
                    onChange({
                      ...table,
                      columns: columns.filter((_, x) => x !== i),
                      rows: rows.map((row) => row.filter((_, x) => x !== i)),
                    })
                  }
                />
              )}
            </span>
          </Field>
        ))}
      </div>
      {columns.length < MOST_COLUMNS && (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...table,
              columns: [...columns, ""],
              rows: rows.map((row) => [...row, ""]),
            })
          }
          className="my-2 rounded-md px-2 py-1 text-sm font-medium hover:bg-black/[0.05]"
        >
          + Column
        </button>
      )}
      <FieldInput
        field={rowsField}
        onChange={({ value }) => {
          const next = JSON.parse(value) as Record<string, string>[];
          onChange({
            ...table,
            rows: next.map((row) => keys.map((key) => row[key] ?? "")),
          });
        }}
      />
    </>
  );
}
