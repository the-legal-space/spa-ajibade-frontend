"use client";

import { liveSite } from "@/lib/admin/demo-live";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Sparkles,
  Eye,
  MessageSquare,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { demoId } from "@/lib/admin/demo";
import {
  getAssistant,
  getFooterOffices,
  getMenu,
  OFFICES_PAGE,
  saveAssistant,
  saveFooterOffices,
  saveMenu,
  type Assistant,
  type MenuItem,
  type OfficeEntry,
} from "@/lib/admin/content";
import { BlockHeader } from "@/components/admin/blocks";
import { LinkInput } from "@/components/admin/link-picker";
import {
  Button,
  Card,
  PageHeader,
  CheckRow,
  ConfirmPublish,
  Dialog,
  Field,
  LoadState,
  ToggleRow,
  errorText,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

/** Swap item i with its neighbour in direction d (−1 up, +1 down). */
function move<T>(list: T[], i: number, d: number) {
  const j = i + d;
  if (j < 0 || j >= list.length) return list;
  const next = [...list];
  next.splice(j, 0, ...next.splice(i, 1));
  return next;
}

/** Shared blocks › Header and menu: add, rename, reorder and remove menu items and their dropdowns. */
export function MenuEditor() {
  const { data, setData, error, loading, reload } = useAsync(getMenu, []);
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [changes, setChanges] = useState<[string, string][]>([]);
  const [adding, setAdding] = useState<{
    parent: string | null;
    item?: MenuItem;
  } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => {
    setItems(data ?? null);
    setChanges([]);
  }, [data]);

  const note = (c: [string, string]) => setChanges((x) => [...x, c]);
  const update = (next: MenuItem[], c: [string, string]) => {
    setItems(next);
    note(c);
  };

  async function publish() {
    if (!items) return;
    try {
      setData(await saveMenu(items));
      setConfirm(false);
      showToast("Menu published.");
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug="menu"
        meta="Shown on every page"
        actions={
          <>
            {changes.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => (setItems(data ?? null), setChanges([]))}
              >
                Discard
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!changes.length}
              onClick={() => setConfirm(true)}
            >
              Publish
            </Button>
          </>
        }
      />
      <div className="mt-6">
        <Button onClick={() => setAdding({ parent: null })}>
          <Plus className="size-4" aria-hidden /> Add menu item
        </Button>
      </div>
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the menu"
      />
      {items && (
        <ul className="mt-4 divide-y divide-black/[0.06] rounded-2xl border border-[#eceef2] bg-white">
          {items.map((it, i) => (
            <li key={it.id}>
              <MenuRow
                item={it}
                first={i === 0}
                last={i === items.length - 1}
                onMove={(d) =>
                  update(move(items, i, d), [
                    "Moved",
                    `${it.label} now comes ${d < 0 ? "before" : "after"} ${items[i + d]?.label}`,
                  ])
                }
                onEdit={() => setAdding({ parent: null, item: it })}
                onRemove={() =>
                  update(
                    items.filter((x) => x.id !== it.id),
                    ["Removed", it.label],
                  )
                }
                onAddChild={
                  it.button ? undefined : () => setAdding({ parent: it.id })
                }
              />
              {it.children.length > 0 && (
                <ul className="divide-y divide-black/[0.06] border-t border-[#f0f2f5]">
                  {it.children.map((c, j) => (
                    <li key={c.id} className="pl-8">
                      <MenuRow
                        item={c}
                        first={j === 0}
                        last={j === it.children.length - 1}
                        onMove={(d) =>
                          update(
                            items.map((x) =>
                              x.id === it.id
                                ? { ...x, children: move(x.children, j, d) }
                                : x,
                            ),
                            ["Moved", `${c.label} in the ${it.label} dropdown`],
                          )
                        }
                        onEdit={() => setAdding({ parent: it.id, item: c })}
                        onRemove={() =>
                          update(
                            items.map((x) =>
                              x.id === it.id
                                ? {
                                    ...x,
                                    children: x.children.filter(
                                      (y) => y.id !== c.id,
                                    ),
                                  }
                                : x,
                            ),
                            ["Removed", `${c.label}, from ${it.label}`],
                          )
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-stone">
        Use the arrows to reorder. Items show on desktop and in the phone menu.
      </p>

      {adding && items && (
        <MenuItemDialog
          parentLabel={
            adding.parent
              ? items.find((x) => x.id === adding.parent)?.label
              : undefined
          }
          item={adding.item}
          after={items[items.length - 2]?.label}
          onClose={() => setAdding(null)}
          onSave={(label, href) => {
            const { parent, item } = adding;
            if (item) {
              const rename = (x: MenuItem) =>
                x.id === item.id ? { ...x, label, href } : x;
              update(
                items.map((x) => ({
                  ...rename(x),
                  children: x.children.map(rename),
                })),
                ["Changed", `${item.label} → ${label}`],
              );
            } else if (parent) {
              const p = items.find((x) => x.id === parent)!;
              update(
                items.map((x) =>
                  x.id === parent
                    ? {
                        ...x,
                        children: [
                          ...x.children,
                          { id: demoId(), label, href, children: [] },
                        ],
                      }
                    : x,
                ),
                ["Dropdown", `${label}, under ${p.label}`],
              );
            } else {
              // New top-level items go before the Discuss a Mandate button.
              const at = items.findIndex((x) => x.button);
              const next = [...items];
              next.splice(at < 0 ? next.length : at, 0, {
                id: demoId(),
                label,
                href,
                children: [],
              });
              update(next, [
                "Added",
                `${label}, after ${next[(at < 0 ? next.length : at) - 1]?.label}`,
              ]);
              showToast(
                `${label} added. Add a dropdown item under it, or publish.`,
              );
            }
            setAdding(null);
          }}
        />
      )}
      {confirm && (
        <ConfirmPublish
          title="Publish the menu?"
          text="The menu changes on every page straight away."
          changes={changes}
          onClose={() => setConfirm(false)}
          onConfirm={publish}
        />
      )}
      {toast}
    </div>
  );
}

function MenuRow({
  item,
  first,
  last,
  onMove,
  onEdit,
  onRemove,
  onAddChild,
}: {
  item: MenuItem;
  first: boolean;
  last: boolean;
  onMove: (d: number) => void;
  onEdit: () => void;
  onRemove: () => void;
  onAddChild?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 text-[15px]">
      <span className="flex flex-col">
        <button
          type="button"
          disabled={first}
          onClick={() => onMove(-1)}
          aria-label={`Move ${item.label} up`}
          className="text-stone disabled:opacity-25 enabled:hover:text-ink"
        >
          <ArrowUp className="size-3.5" />
        </button>
        <button
          type="button"
          disabled={last}
          onClick={() => onMove(1)}
          aria-label={`Move ${item.label} down`}
          className="text-stone disabled:opacity-25 enabled:hover:text-ink"
        >
          <ArrowDown className="size-3.5" />
        </button>
      </span>
      <span className="min-w-0 flex-1 font-medium">
        {item.label}
        {item.children.length > 0 && (
          <span className="ml-1.5 text-sm font-normal text-stone">
            · {item.children.length} in dropdown
          </span>
        )}
        {item.button && (
          <span className="ml-1.5 text-sm font-normal text-stone">
            · button
          </span>
        )}
      </span>
      <span className="hidden w-48 truncate text-sm text-stone sm:block">
        {item.href}
      </span>
      {onAddChild && (
        <button
          type="button"
          onClick={onAddChild}
          className="text-sm text-stone hover:text-ink"
        >
          + Dropdown
        </button>
      )}
      <button
        type="button"
        onClick={onEdit}
        className="text-sm text-stone hover:text-ink"
      >
        Edit
      </button>
      {!item.button && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.label}`}
          className="text-stone hover:text-danger"
        >
          <Trash2 className="size-4" />
        </button>
      )}
    </div>
  );
}

function MenuItemDialog({
  parentLabel,
  item,
  after,
  onClose,
  onSave,
}: {
  parentLabel?: string;
  item?: MenuItem;
  after?: string;
  onClose: () => void;
  onSave: (label: string, href: string) => void;
}) {
  const [label, setLabel] = useState(item?.label ?? "");
  const [href, setHref] = useState(
    item?.href ?? (parentLabel ? "" : "/responsible-business/"),
  );
  return (
    <Dialog
      title={
        item
          ? "Edit menu item"
          : parentLabel
            ? "Add dropdown item"
            : "Add menu item"
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!label.trim() || !href.trim()}
            onClick={() => onSave(label.trim(), href.trim())}
          >
            {item ? "Save" : parentLabel ? "Add" : "Add item"}
          </Button>
        </>
      }
    >
      <Field label="Label">
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className={inputClass}
          autoFocus
        />
      </Field>
      <Field
        label="Goes to"
        hint={
          parentLabel
            ? "A page, or a section of one (e.g. /responsible-business/#pro-bono)."
            : undefined
        }
      >
        <LinkInput label="Goes to" value={href} onChange={setHref} />
      </Field>
      <p className="mt-3 text-xs text-stone">
        {parentLabel
          ? `Shows under ${parentLabel}.`
          : item
            ? ""
            : `Goes after ${after ?? "the last item"}. Shows on desktop and in the phone menu.`}
      </p>
    </Dialog>
  );
}

/** Shared blocks › Footer and offices: the offices, in order, with a footer preview. */
export function FooterEditor() {
  const { data, setData, error, loading, reload } = useAsync(
    getFooterOffices,
    [],
  );
  // What the live footer shows, so the counts below are the website's, not fixed text.
  const { data: site } = useAsync(liveSite, []);
  const footer = site?.footer;
  const [list, setList] = useState<OfficeEntry[] | null>(null);
  const [editing, setEditing] = useState<OfficeEntry | "new" | null>(null);
  const [changes, setChanges] = useState<[string, string][]>([]);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => {
    setList(data ?? null);
    setChanges([]);
  }, [data]);

  return (
    <div>
      <BlockHeader
        slug="footer"
        meta="Shown on every page"
        actions={
          <Button
            variant="primary"
            disabled={!changes.length}
            onClick={() => setConfirm(true)}
          >
            Publish
          </Button>
        }
      />
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the footer"
      />
      {list && (
        <div className="mt-4 space-y-6">
          <Card
            title="Offices, in order"
            note="Offices show in the footer and in the Privacy Policy contact section."
          >
            {list.map((o, i) => (
              <div key={o.id} className="flex items-center gap-3 px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs font-medium text-white">
                  {o.name.slice(0, 2).toUpperCase()}
                </span>
                <button
                  type="button"
                  onClick={() => setEditing(o)}
                  className="min-w-0 flex-1 text-left hover:underline"
                >
                  <span className="block font-semibold">{o.name}</span>
                  <span className="block truncate text-sm text-stone">
                    {o.address} · {o.email} · {o.phone}
                  </span>
                </button>
                <span className="flex flex-col">
                  <button
                    type="button"
                    disabled={i === 0}
                    onClick={() => (
                      setList(move(list, i, -1)),
                      setChanges((c) => [...c, ["Moved", `${o.name} up`]])
                    )}
                    aria-label={`Move ${o.name} up`}
                    className="text-stone disabled:opacity-25 enabled:hover:text-ink"
                  >
                    <ArrowUp className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={i === list.length - 1}
                    onClick={() => (
                      setList(move(list, i, 1)),
                      setChanges((c) => [...c, ["Moved", `${o.name} down`]])
                    )}
                    aria-label={`Move ${o.name} down`}
                    className="text-stone disabled:opacity-25 enabled:hover:text-ink"
                  >
                    <ArrowDown className="size-3.5" />
                  </button>
                </span>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] text-stone hover:text-ink"
            >
              <Plus className="size-4" aria-hidden /> Add office
            </button>
          </Card>
          <Card title="Links">
            {[
              [
                "Quick Links",
                footer?.links
                  ? `${footer.links.length} ${footer.links.length === 1 ? "link" : "links"}`
                  : "…",
              ],
              [
                "Practice areas",
                footer?.practiceAreas
                  ? `${footer.practiceAreas.length} shown`
                  : "…",
              ],
              [
                "Legal",
                footer?.legalLinks
                  ? footer.legalLinks.map((l) => l.label).join(" · ") || "None"
                  : "…",
              ],
              [
                "Copyright",
                (footer?.copyright || "© {year} S.P.A. Ajibade & Co.").replace(
                  /\{year\}/g,
                  String(new Date().getFullYear()),
                ),
              ],
            ].map(([k, v]) => (
              <div
                key={k}
                className="flex justify-between gap-4 px-4 py-3 text-[15px]"
              >
                <span>{k}</span>
                <span className="text-stone">{v}</span>
              </div>
            ))}
          </Card>
          <section>
            <h2 className="mb-2 text-sm font-semibold">Footer preview</h2>
            <div className="grid gap-4 rounded-xl bg-ink p-5 text-[12px] leading-5 text-white/80 sm:grid-cols-4">
              {list.map((o) => (
                <div key={o.id}>
                  <p className="font-semibold text-white">{o.name}</p>
                  <p>{o.address}</p>
                  <p>{o.email}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {editing && list && (
        <OfficeDialog
          office={editing === "new" ? undefined : editing}
          after={list[list.length - 1]?.name}
          onClose={() => setEditing(null)}
          onSave={(o) => {
            const isNew = editing === "new";
            setList(
              isNew ? [...list, o] : list.map((x) => (x.id === o.id ? o : x)),
            );
            setChanges((c) => [
              ...c,
              isNew
                ? [
                    "Footer",
                    `${o.name} added after ${list[list.length - 1]?.name}`,
                  ]
                : ["Changed", `${o.name} office details`],
            ]);
            setEditing(null);
          }}
        />
      )}
      {confirm && list && (
        <ConfirmPublish
          title={`Publish ${list.length} offices?`}
          text="Every page that lists offices changes straight away."
          changes={[
            ...changes,
            ...(OFFICES_PAGE
              ? [["Our Offices", `Shows ${list.length} offices`] as [string, string]]
              : []),
            ["Privacy Policy", `Contact section lists ${list.length} offices`],
          ]}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              setData(await saveFooterOffices(list));
              setConfirm(false);
              showToast("Offices published.");
            } catch (err) {
              showToast(errorText(err));
            }
          }}
        />
      )}
      {toast}
    </div>
  );
}

function OfficeDialog({
  office,
  after,
  onClose,
  onSave,
}: {
  office?: OfficeEntry;
  after?: string;
  onClose: () => void;
  onSave: (o: OfficeEntry) => void;
}) {
  const [o, setO] = useState<OfficeEntry>(
    office ?? {
      id: demoId(),
      name: "",
      address: "",
      email: "",
      phone: "",
      map: "",
    },
  );
  const set =
    (k: keyof OfficeEntry) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setO({ ...o, [k]: e.target.value });
  const valid = o.name.trim() && o.address.trim() && /@/.test(o.email);
  return (
    <Dialog
      title={office ? `${office.name} office` : "Add office"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!valid} onClick={() => onSave(o)}>
            {office ? "Save" : "Add office"}
          </Button>
        </>
      }
    >
      <Field label="Name">
        <input
          value={o.name}
          onChange={set("name")}
          className={inputClass}
          placeholder="Port Harcourt"
          autoFocus
        />
      </Field>
      <Field label="Address">
        <input
          value={o.address}
          onChange={set("address")}
          className={inputClass}
        />
      </Field>
      <Field label="Email">
        <input
          type="email"
          value={o.email}
          onChange={set("email")}
          className={inputClass}
        />
      </Field>
      <Field label="Phone">
        <input
          value={o.phone}
          onChange={set("phone")}
          className={inputClass}
          placeholder="+234 …"
        />
      </Field>
      <Field
        label="Map link"
        hint="Leave empty to search Google Maps for the address."
      >
        <input value={o.map} onChange={set("map")} className={inputClass} />
      </Field>
      {!office && (
        <p className="mt-3 text-xs text-stone">
          Goes last, after {after}. Reorder with the arrows.
        </p>
      )}
    </Dialog>
  );
}

/** Shared blocks › SPAACO AI assistant: greeting, suggested questions, what it answers from; with a test panel. */
export function AssistantEditor() {
  const { data, setData, error, loading, reload } = useAsync(getAssistant, []);
  const [a, setA] = useState<Assistant | null>(null);
  const [testing, setTesting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setA(data ?? null), [data]);
  const dirty = JSON.stringify(a) !== JSON.stringify(data);

  return (
    <div>
      <BlockHeader
        slug="assistant"
        actions={
          <>
            <Button onClick={() => setTesting(true)} disabled={!a}>
              <MessageSquare className="size-4" aria-hidden /> Test
            </Button>
            <Button
              variant="primary"
              disabled={!dirty}
              onClick={() => setConfirm(true)}
            >
              Publish
            </Button>
          </>
        }
      />
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the assistant"
      />
      {a && (
        <div className="mt-4 space-y-6">
          <Card title="Assistant">
            <ToggleRow
              label="Show “Chat with us” on every page"
              checked={a.enabled}
              onChange={(v) => setA({ ...a, enabled: v })}
            />
            <label className="block px-4 py-3">
              <span className="text-sm text-stone">Greeting</span>
              <textarea
                value={a.greeting}
                rows={2}
                onChange={(e) => setA({ ...a, greeting: e.target.value })}
                className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none"
              />
            </label>
          </Card>
          <Card
            title="Suggested questions"
            note="Shown as buttons when the chat opens. Keep them to questions the FAQs answer."
          >
            {a.suggestions.map((s, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <label className="min-w-0 flex-1">
                  <span className="text-sm text-stone">Suggestion {i + 1}</span>
                  <input
                    value={s}
                    onChange={(e) => {
                      setA({
                        ...a,
                        suggestions: a.suggestions.map((x, j) =>
                          j === i ? e.target.value : x,
                        ),
                      });
                    }}
                    onBlur={() =>
                      dirty &&
                      showToast(
                        "Suggestion changed. Test it before publishing.",
                      )
                    }
                    className="mt-1 w-full bg-transparent text-[15px] outline-none"
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Remove suggestion ${i + 1}`}
                  onClick={() =>
                    setA({
                      ...a,
                      suggestions: a.suggestions.filter((_, j) => j !== i),
                    })
                  }
                  className="text-stone hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
            {a.suggestions.length < 4 && (
              <button
                type="button"
                onClick={() =>
                  setA({ ...a, suggestions: [...a.suggestions, ""] })
                }
                className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] text-stone hover:text-ink"
              >
                <Plus className="size-4" aria-hidden /> Add a suggestion
              </button>
            )}
          </Card>
          <Card
            title="Answers from"
            note="It never gives legal advice, and offers Discuss a Mandate when it can't answer."
          >
            {a.sources.map((s, i) => (
              <CheckRow
                key={s.label}
                label={s.label}
                checked={s.on}
                onChange={(on) =>
                  setA({
                    ...a,
                    sources: a.sources.map((x, j) =>
                      j === i ? { ...x, on } : x,
                    ),
                  })
                }
              />
            ))}
          </Card>
        </div>
      )}
      {testing && a && (
        <TestPanel assistant={a} onClose={() => setTesting(false)} />
      )}
      {confirm && a && (
        <ConfirmPublish
          title="Publish the assistant?"
          text="Visitors see the change the next time they open “Chat with us”."
          changes={[
            ["Greeting", a.greeting],
            ["Suggestions", a.suggestions.filter(Boolean).join(" · ")],
            [
              "Answers from",
              a.sources
                .filter((s) => s.on)
                .map((s) => s.label)
                .join(", "),
            ],
          ]}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              setData(await saveAssistant(a));
              setConfirm(false);
              showToast("Assistant published.");
            } catch (err) {
              showToast(errorText(err));
            }
          }}
        />
      )}
      {toast}
    </div>
  );
}

function TestPanel({
  assistant,
  onClose,
}: {
  assistant: Assistant;
  onClose: () => void;
}) {
  const [asked, setAsked] = useState<string[]>([]);
  return (
    <Dialog
      title="Test the assistant"
      onClose={onClose}
      wide
      footer={
        <Button variant="primary" onClick={onClose}>
          Looks good
        </Button>
      }
    >
      <div className="overflow-hidden rounded-xl border border-[#e4e7ec]">
        <p className="flex items-center gap-2 bg-ink px-4 py-2.5 text-sm font-semibold text-white">
          SPAACO AI{" "}
          <span className="font-normal text-white/60">· test, not live</span>
        </p>
        <div className="space-y-3 p-4 text-sm">
          <p className="w-fit max-w-[85%] rounded-2xl bg-[#f2f4f7] px-3 py-2">
            {assistant.greeting}
          </p>
          <div className="flex flex-wrap gap-2">
            {assistant.suggestions.filter(Boolean).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setAsked((x) => [...x, s])}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs hover:border-ink/40",
                  asked.includes(s) ? "border-ink" : "border-[#d0d5dd]",
                )}
              >
                {s}
              </button>
            ))}
          </div>
          {asked.map((q, i) => (
            <div key={i} className="space-y-2">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl bg-ink px-3 py-2 text-white">
                {q}
              </p>
              <p className="w-fit max-w-[85%] rounded-2xl bg-[#f2f4f7] px-3 py-2">
                [The FAQ answer to “{q}”]
                <span className="mt-1 block text-xs text-stone">
                  From FAQs · test answer
                </span>
              </p>
            </div>
          ))}
        </div>
        <p className="border-t border-[#e4e7ec] px-4 py-2 text-[11px] text-stone">
          SPAACO AI gives general information, not legal advice.
        </p>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-stone">
        <Eye className="size-3.5" aria-hidden /> Uses your unpublished changes.
        Nothing here is saved or counted as a chat.
      </p>
    </Dialog>
  );
}

/** Our Offices while the page is switched off (OFFICES_PAGE): where the office details are edited instead. */
export function OfficesPageOff() {
  return (
    <div className="space-y-4">
      <PageHeader title="Our Offices" icon={Building2} />
      <Card title="Not on the website">
        <div className="space-y-3 px-4 py-4 text-[15px]">
          <p>
            The firm doesn&apos;t use a separate Offices page. Each office&apos;s address, phone and email
            show in the footer of every page.
          </p>
          <Link
            href="/admin/blocks/footer/"
            className="inline-flex h-10 items-center rounded-xl bg-action px-4 font-medium text-white hover:bg-action-hover"
          >
            Edit the offices in Footer and offices
          </Link>
        </div>
      </Card>
    </div>
  );
}

/** SPAACO AI's screens while the server doesn't have it (AI_ASSISTANT is off). */
export function AiOff({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <PageHeader title={title} icon={Sparkles} />
      <Card title="Not switched on yet">
        <div className="space-y-3 px-4 py-4 text-[15px]">
          <p>
            SPAACO AI and its “Chat with us” box aren&apos;t on the website yet. This page comes back when they are.
          </p>
          <p className="text-stone">Your FAQs still show on the website as usual.</p>
          <Link
            href="/admin/blocks/faqs/"
            className="inline-flex h-10 items-center rounded-xl bg-action px-4 font-medium text-white hover:bg-action-hover"
          >
            Go to FAQs
          </Link>
        </div>
      </Card>
    </div>
  );
}
