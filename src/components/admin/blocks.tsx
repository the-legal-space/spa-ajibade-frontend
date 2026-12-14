"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Calendar,
  ChevronRight,
  Globe,
  Layers,
  LayoutGrid,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BLOCKS,
  deleteFaq,
  getAnnouncement,
  getContactDirectory,
  getSimpleBlock,
  getSystemPages,
  listBlocks,
  listFaqs,
  saveAnnouncement,
  saveContactDirectory,
  saveSimpleBlock,
  saveSystemPages,
  type Announcement,
  type ContactEntry,
  type Faq,
  type SimpleBlock,
  type SystemPages,
} from "@/lib/admin/content";
import {
  readFields,
  writeFields,
  type FieldDef,
  type SectionField,
} from "@/lib/admin/fields";
import { FaqDialog } from "@/components/admin/faq-dialog";
import { FieldList } from "@/components/admin/field-input";
import {
  BackLink,
  Button,
  Card,
  ConfirmPublish,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  inputClass,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const ICONS: Record<string, typeof Layers> = {
  "top-bar": Layers,
  menu: LayoutGrid,
  announcement: Bell,
  search: Search,
  newsletter: Mail,
  faqs: MessageSquare,
  "closing-banner": Layers,
  footer: Globe,
  "contact-directory": Mail,
  "system-pages": Layers,
  assistant: Sparkles,
  booking: Calendar,
};

/** Library › Shared blocks: the ten pieces that show on many pages. One edit updates every page. */
export function BlocksView() {
  const { data, error, loading, reload } = useAsync(listBlocks, [], "blocks");
  return (
    <div>
      <PageHeader
        title="Shared blocks"
        chip={<CountChip>{BLOCKS.length} blocks</CountChip>}
        meta="One edit updates every page that shows the block"
      />
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="shared blocks"
      />
      {data && (
        <ul className="mt-7 grid gap-3 sm:grid-cols-2">
          {data.map((b) => {
            const Icon = ICONS[b.slug] ?? Layers;
            return (
              <li key={b.slug}>
                <Link
                  href={`/admin/blocks/${b.slug}/`}
                  className="flex h-full items-start gap-4 rounded-xl border border-black/10 bg-white p-5 hover:border-black/25"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-black/[0.05]">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2 font-semibold">
                      {b.title}
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          b.state === "live" ? "text-ink" : "text-stone",
                        )}
                      >
                        {b.state}
                      </span>
                    </span>
                    <span className="mt-1 block text-[15px] leading-6 text-ink-700">
                      {b.text}
                    </span>
                    <span className="mt-1 block text-xs text-stone">
                      {b.meta}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-stone"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Header shared by every block editor: back link, title, "Shared" chip and the actions. */
export function BlockHeader({
  slug,
  actions,
  meta,
}: {
  slug: string;
  actions?: React.ReactNode;
  meta?: string;
}) {
  const b = BLOCKS.find((x) => x.slug === slug);
  return (
    <>
      <BackLink href="/admin/blocks/">Shared blocks</BackLink>
      <div className="mt-4">
        <PageHeader
          title={b?.title ?? "Block"}
          chip={<CountChip>Shared</CountChip>}
          meta={meta ?? b?.meta}
          actions={actions}
        />
      </div>
    </>
  );
}

/** Top bar, Site search, Newsletter signup and Closing banner: a few text fields each. */
export function SimpleBlockEditor({ slug }: { slug: string }) {
  const { data, setData, error, loading, reload } = useAsync(
    () => getSimpleBlock(slug),
    [slug],
  );
  const [draft, setDraft] = useState<SimpleBlock | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setDraft(data ?? null), [data]);
  const changed =
    draft && data
      ? draft.fields.filter((f, i) => f.value !== data.fields[i]?.value)
      : [];

  async function publish() {
    if (!draft) return;
    try {
      setData(await saveSimpleBlock(draft));
      setConfirm(false);
      showToast("Published. Every page shows the change.");
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug={slug}
        actions={
          <>
            {changed.length > 0 && (
              <Button variant="ghost" onClick={() => setDraft(data ?? null)}>
                Discard
              </Button>
            )}
            <Button
              variant="primary"
              disabled={!changed.length}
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
        label="the block"
      />
      {draft && (
        <Card className="mt-7 max-w-2xl">
          {draft.fields.map((f, i) => (
            <label key={f.key} className="block px-4 py-3">
              <span className="block text-sm text-stone">{f.label}</span>
              {f.long ? (
                <textarea
                  value={f.value}
                  rows={2}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      fields: draft.fields.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    })
                  }
                  className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none"
                />
              ) : (
                <input
                  value={f.value}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      fields: draft.fields.map((x, j) =>
                        j === i ? { ...x, value: e.target.value } : x,
                      ),
                    })
                  }
                  className="mt-1 w-full bg-transparent text-[15px] outline-none"
                />
              )}
              {f.hint && (
                <span className="mt-1 block text-xs text-stone">{f.hint}</span>
              )}
            </label>
          ))}
        </Card>
      )}
      {confirm && (
        <ConfirmPublish
          title="Publish the change?"
          text="Every page that shows this block changes straight away."
          changes={changed.map((f) => [f.label, f.value || "(empty)"])}
          onClose={() => setConfirm(false)}
          onConfirm={publish}
        />
      )}
      {toast}
    </div>
  );
}

const SYSTEM_PAGE_FIELDS: FieldDef[] = [
  {
    key: "notFound.heading",
    label: "404 heading",
    type: "text",
    required: true,
  },
  { key: "notFound.text", label: "404 text", type: "long", required: true },
  {
    key: "notFound.links",
    label: "404 links",
    type: "rows",
    rowName: "Link",
    columns: [
      { key: "label", label: "Label", type: "text", required: true },
      { key: "href", label: "Address", type: "text", required: true },
    ],
  },
  {
    key: "unsubscribe.heading",
    label: "Unsubscribe heading",
    type: "text",
    required: true,
  },
  {
    key: "unsubscribe.text",
    label: "Unsubscribe text",
    type: "long",
    required: true,
  },
  {
    key: "unsubscribe.fieldLabel",
    label: "Email field label",
    type: "text",
    required: true,
  },
  {
    key: "unsubscribe.buttonLabel",
    label: "Unsubscribe button",
    type: "text",
    required: true,
  },
  {
    key: "unsubscribe.successMessage",
    label: "Unsubscribe success",
    type: "long",
    required: true,
  },
  {
    key: "search.helperText",
    label: "Search helper text",
    type: "text",
    required: true,
  },
  {
    key: "search.noResultsMessage",
    label: "No-results text",
    type: "long",
    required: true,
  },
  {
    key: "search.links",
    label: "Search links",
    type: "rows",
    rowName: "Link",
    columns: [
      { key: "label", label: "Label", type: "text", required: true },
      { key: "href", label: "Address", type: "text", required: true },
    ],
  },
  {
    key: "mandate.stepNames",
    label: "Discuss a Mandate step names",
    type: "list",
    required: true,
  },
  {
    key: "mandate.consentText",
    label: "Consent text",
    type: "long",
    required: true,
  },
  {
    key: "mandate.confirmationTitle",
    label: "Confirmation heading",
    type: "text",
    required: true,
  },
  {
    key: "mandate.confirmationText",
    label: "Confirmation text",
    type: "long",
    required: true,
  },
];

/** Shared blocks › Contact directory. */
export function ContactDirectoryEditor() {
  const { data, setData, error, loading, reload } = useAsync(
    getContactDirectory,
    [],
  );
  const [list, setList] = useState<ContactEntry[] | null>(null);
  const [editing, setEditing] = useState<ContactEntry | "new" | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setList(data ?? null), [data]);
  const changed = JSON.stringify(list) !== JSON.stringify(data);

  async function publish() {
    if (!list) return;
    try {
      setData(await saveContactDirectory(list));
      setConfirm(false);
      showToast("Contact directory published.");
    } catch (err) {
      showToast(errorText(err));
    }
  }

  function move(index: number, distance: -1 | 1) {
    if (!list) return;
    const next = index + distance;
    if (next < 0 || next >= list.length) return;
    const reordered = [...list];
    const current = reordered[index];
    const target = reordered[next];
    if (!current || !target) return;
    reordered[index] = target;
    reordered[next] = current;
    setList(reordered);
  }

  return (
    <div>
      <BlockHeader
        slug="contact-directory"
        actions={
          <Button
            variant="primary"
            disabled={!changed}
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
        label="the contact directory"
      />
      {list && (
        <Card
          title="Named inboxes"
          note="Pages and forms pick from this list."
          className="mt-7 max-w-2xl"
        >
          {list.map((entry, index) => (
            <div key={entry.key} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{entry.label}</span>
                <span className="block truncate text-xs text-stone">
                  {entry.key} · {entry.email || "No email"}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Move ${entry.label} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="p-1 text-stone disabled:opacity-30 hover:text-ink"
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Move ${entry.label} down`}
                disabled={index === list.length - 1}
                onClick={() => move(index, 1)}
                className="p-1 text-stone disabled:opacity-30 hover:text-ink"
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Edit ${entry.label}`}
                onClick={() => setEditing(entry)}
                className="p-1 text-stone hover:text-ink"
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                aria-label={`Remove ${entry.label}`}
                onClick={() =>
                  setList(list.filter((item) => item.key !== entry.key))
                }
                className="p-1 text-stone hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          {!list.length && (
            <p className="px-4 py-6 text-center text-sm text-stone">
              No contacts yet.
            </p>
          )}
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-stone hover:text-ink"
          >
            <Plus className="size-4" aria-hidden /> Add contact
          </button>
        </Card>
      )}
      {editing && list && (
        <ContactDialog
          entry={editing === "new" ? undefined : editing}
          taken={list
            .filter(
              (item) => item.key !== (editing === "new" ? "" : editing.key),
            )
            .map((item) => item.key)}
          onClose={() => setEditing(null)}
          onSave={(entry) => {
            setList(
              editing === "new"
                ? [...list, entry]
                : list.map((item) => (item.key === editing.key ? entry : item)),
            );
            setEditing(null);
          }}
        />
      )}
      {confirm && (
        <ConfirmPublish
          title="Publish the contact directory?"
          text="Offices and other pages will use the new list."
          changes={[["Contacts", `${list?.length ?? 0} named inboxes`]]}
          onClose={() => setConfirm(false)}
          onConfirm={publish}
        />
      )}
      {toast}
    </div>
  );
}

function ContactDialog({
  entry,
  taken,
  onClose,
  onSave,
}: {
  entry?: ContactEntry;
  taken: string[];
  onClose: () => void;
  onSave: (entry: ContactEntry) => void;
}) {
  const [key, setKey] = useState(entry?.key ?? "");
  const [label, setLabel] = useState(entry?.label ?? "");
  const [email, setEmail] = useState(entry?.email ?? "");
  const keyValid = /^[a-z0-9-]+$/.test(key) && !taken.includes(key);
  const emailValid =
    !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Dialog
      title={entry ? "Edit contact" : "Add contact"}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!keyValid || !label.trim() || !emailValid}
            onClick={() =>
              onSave({
                key: key.trim(),
                label: label.trim(),
                email: email.trim(),
              })
            }
          >
            {entry ? "Save" : "Add"}
          </Button>
        </>
      }
    >
      <Field
        label="Key"
        hint="Lowercase letters, numbers and hyphens. This is the id pages use."
      >
        <input
          value={key}
          readOnly={!!entry}
          onChange={(event) => setKey(event.target.value)}
          className={inputClass}
          autoFocus
        />
      </Field>
      <Field label="Label">
        <input
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Email" hint="Optional.">
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClass}
        />
      </Field>
      {!keyValid && key && (
        <p className="mt-3 text-sm text-danger">
          Use a unique lowercase key with no spaces.
        </p>
      )}
      {!emailValid && (
        <p className="mt-3 text-sm text-danger">Enter a valid email address.</p>
      )}
    </Dialog>
  );
}

/** Shared blocks › System page texts. */
export function SystemPagesEditor() {
  const { data, setData, error, loading, reload } = useAsync(
    getSystemPages,
    [],
  );
  const [pages, setPages] = useState<SystemPages | null>(null);
  const [fields, setFields] = useState<SectionField[]>([]);
  const [fieldLabelsText, setFieldLabelsText] = useState("{}");
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (!data) return;
    setPages(structuredClone(data));
    setFields(readFields(SYSTEM_PAGE_FIELDS, data, {}));
    setFieldLabelsText(
      JSON.stringify(data.mandate?.fieldLabels ?? {}, null, 2),
    );
  }, [data]);

  const labels = (() => {
    try {
      const value = JSON.parse(fieldLabelsText) as unknown;
      if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
      const entries = Object.entries(value);
      if (
        entries.some(([key, item]) => !key.trim() || typeof item !== "string")
      )
        return null;
      return Object.fromEntries(entries) as Record<string, string>;
    } catch {
      return null;
    }
  })();

  const dirty =
    !!pages &&
    (JSON.stringify(pages) !== JSON.stringify(data) ||
      fieldLabelsText !==
        JSON.stringify(data?.mandate?.fieldLabels ?? {}, null, 2));

  function changeFields(next: SectionField[]) {
    if (!pages) return;
    const copy = structuredClone(pages);
    writeFields(copy, next, true);
    setPages(copy);
    setFields(next);
  }

  async function publish() {
    if (!pages || !labels) return;
    const mandate = pages.mandate ?? {
      stepNames: [],
      fieldLabels: {},
      consentText: "",
      confirmationTitle: "",
      confirmationText: "",
    };
    const next = structuredClone(pages);
    next.mandate = { ...mandate, fieldLabels: labels };
    try {
      setData(await saveSystemPages(next));
      setPages(next);
      setFieldLabelsText(JSON.stringify(labels, null, 2));
      setConfirm(false);
      showToast("System page texts published.");
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug="system-pages"
        actions={
          <Button
            variant="primary"
            disabled={!dirty || !labels}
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
        label="the system page texts"
      />
      {pages && (
        <Card
          title="System page copy"
          note="The public fallback remains in place until a value is set."
          className="mt-7 max-w-3xl"
        >
          <div className="p-4">
            <FieldList fields={fields} onChange={changeFields} />
            <Field
              label="Discuss a Mandate field labels"
              hint='JSON object, for example { "name": "Full name" }.'
            >
              <textarea
                value={fieldLabelsText}
                rows={6}
                onChange={(event) => setFieldLabelsText(event.target.value)}
                className={textareaClass}
              />
            </Field>
            {!labels && (
              <p className="mt-3 text-sm text-danger">
                Field labels must be a JSON object of text values.
              </p>
            )}
          </div>
        </Card>
      )}
      {confirm && (
        <ConfirmPublish
          title="Publish the system page texts?"
          text="These texts will replace the current public fallbacks."
          changes={[
            ["System pages", "404, unsubscribe, search and Discuss a Mandate"],
          ]}
          onClose={() => setConfirm(false)}
          onConfirm={publish}
        />
      )}
      {toast}
    </div>
  );
}

/** Shared blocks › FAQs. */
export function FaqsEditor() {
  const { data, setData, error, loading, reload } = useAsync(listFaqs, []);
  const [editing, setEditing] = useState<Partial<Faq> | null>(null);
  const [toast, showToast] = useToast();
  const faqs = data ?? [];
  return (
    <div>
      <BlockHeader
        slug="faqs"
        meta={`${faqs.length} questions · shared across pages`}
        actions={
          <Button variant="primary" onClick={() => setEditing({})}>
            <Plus className="size-4" aria-hidden /> Add FAQ
          </Button>
        }
      />
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="FAQs"
      />
      {data && (
        <div className="mt-7">
          <Table head={["Question", "Shows on", "Status", ""]}>
            {faqs.map((f) => (
              <tr
                key={f.id}
                className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
              >
                <td className="py-4 pl-5 pr-4 font-medium">
                  <button
                    type="button"
                    className="text-left hover:underline"
                    onClick={() => setEditing(f)}
                  >
                    {f.question}
                  </button>
                </td>
                <td className="px-4 py-4 text-sm text-stone">
                  {f.shownOn.join(" · ") || "SPAACO AI only"}
                </td>
                <td className="px-4 py-4">
                  <StatusPill tone="dot">Live</StatusPill>
                </td>
                <td className="whitespace-nowrap pr-4 text-right">
                  <button
                    type="button"
                    aria-label={`Edit ${f.question}`}
                    onClick={() => setEditing(f)}
                    className="p-1.5 text-stone hover:text-ink"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${f.question}`}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          `Delete “${f.question}”? It goes to Trash for 30 days.`,
                        )
                      )
                        return;
                      try {
                        await deleteFaq(f.id);
                        setData(faqs.filter((x) => x.id !== f.id));
                        showToast("FAQ moved to Trash.");
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                    className="p-1.5 text-stone hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!faqs.length && <EmptyRow colSpan={4}>No FAQs yet.</EmptyRow>}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">
            SPAACO AI answers from these FAQs.
          </p>
        </div>
      )}
      {editing && (
        <FaqDialog
          faq={editing}
          onClose={() => setEditing(null)}
          onSaved={(f) => {
            setData(
              faqs.some((x) => x.id === f.id)
                ? faqs.map((x) => (x.id === f.id ? f : x))
                : [...faqs, f],
            );
            setEditing(null);
            showToast(editing.id ? "FAQ updated." : "FAQ added.");
          }}
        />
      )}
      {toast}
    </div>
  );
}

const fmtWhen = (v: string) =>
  new Date(v).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Shared blocks › Announcement bar: text, link, start and end, style; with a live preview. */
export function AnnouncementEditor() {
  const { data, setData, error, loading, reload } = useAsync(
    getAnnouncement,
    [],
  );
  const [a, setA] = useState<Announcement | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setA(data ?? null), [data]);
  const dirty = JSON.stringify(a) !== JSON.stringify(data);
  const invalid = a && a.enabled && a.ends <= a.starts;

  async function save(next: Announcement, msg: string) {
    try {
      setData(await saveAnnouncement(next));
      setConfirm(false);
      showToast(msg);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug="announcement"
        meta="Top of every page"
        actions={
          <>
            {dirty && (
              <Button variant="ghost" onClick={() => setA(data ?? null)}>
                Discard
              </Button>
            )}
            <Button
              disabled={!dirty || !a}
              onClick={() =>
                a &&
                save(
                  { ...a, enabled: false },
                  "Draft saved. The bar stays off.",
                )
              }
            >
              Save draft
            </Button>
            <Button
              variant="primary"
              disabled={!a?.enabled || !!invalid || !a.text.trim()}
              onClick={() => setConfirm(true)}
            >
              Schedule
            </Button>
          </>
        }
      />
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the announcement bar"
      />
      {a && (
        <div className="mt-7 grid gap-8 lg:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-semibold">Live preview</p>
            <div className="overflow-hidden rounded-xl border border-black/10 bg-white">
              {a.enabled ? (
                <div
                  className={cn(
                    "flex items-center justify-between gap-3 px-4 py-2.5 text-[13px] text-white",
                    a.colour === "black" ? "bg-ink" : "bg-card-blue",
                  )}
                >
                  <span>{a.text}</span>
                  <span className="shrink-0 underline">{a.linkLabel}</span>
                  {a.dismissible && <span aria-hidden>×</span>}
                </div>
              ) : (
                <p className="bg-black/[0.03] px-4 py-2.5 text-[13px] text-stone">
                  The bar is off.
                </p>
              )}
              <div className="px-4 py-6">
                <p className="text-xs text-stone">SITE HEADER</p>
                <p className="mt-2 font-semibold">[Page content]</p>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <Card title="Message">
              <label className="block px-4 py-3">
                <span className="text-sm text-stone">Text</span>
                <textarea
                  value={a.text}
                  rows={2}
                  onChange={(e) => setA({ ...a, text: e.target.value })}
                  className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none"
                />
              </label>
              <label className="block px-4 py-3">
                <span className="text-sm text-stone">Link label</span>
                <input
                  value={a.linkLabel}
                  onChange={(e) => setA({ ...a, linkLabel: e.target.value })}
                  className="mt-1 w-full bg-transparent text-[15px] outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Link goes to
                <select
                  value={a.linkTo}
                  onChange={(e) => setA({ ...a, linkTo: e.target.value })}
                  className="bg-transparent text-right text-stone outline-none"
                >
                  <option value="/discuss/">Discuss a Mandate</option>
                  <option value="/our-offices/">Our Offices</option>
                  <option value="/insights/">Insights & News</option>
                </select>
              </label>
            </Card>
            <Card
              title="When"
              note={
                invalid ? (
                  <span className="text-danger">
                    The end must be after the start.
                  </span>
                ) : (
                  "It hides itself at the end date."
                )
              }
            >
              <ToggleRow
                label="Show the bar"
                checked={a.enabled}
                onChange={(v) => setA({ ...a, enabled: v })}
              />
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Starts
                <input
                  type="datetime-local"
                  value={a.starts}
                  onChange={(e) => setA({ ...a, starts: e.target.value })}
                  className="bg-transparent text-right text-stone outline-none"
                />
              </label>
              <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Ends
                <input
                  type="datetime-local"
                  value={a.ends}
                  onChange={(e) => setA({ ...a, ends: e.target.value })}
                  className="bg-transparent text-right text-stone outline-none"
                />
              </label>
            </Card>
            <Card title="Style">
              <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
                Colour
                <span className="flex rounded-lg bg-black/[0.05] p-0.5 text-sm">
                  {(["black", "slate"] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={a.colour === c}
                      onClick={() => setA({ ...a, colour: c })}
                      className={cn(
                        "rounded-md px-3 py-1 capitalize hover:text-ink",
                        a.colour === c && "bg-white shadow-sm",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </span>
              </div>
              <ToggleRow
                label="Let visitors close it"
                checked={a.dismissible}
                onChange={(v) => setA({ ...a, dismissible: v })}
              />
            </Card>
          </div>
        </div>
      )}
      {confirm && a && (
        <ConfirmPublish
          title="Schedule the announcement bar?"
          text="It appears on every page at the start time and hides itself at the end."
          changes={[
            ["Shows", `${fmtWhen(a.starts)} → ${fmtWhen(a.ends)}`],
            ["Text", a.text],
          ]}
          action="Schedule"
          onClose={() => setConfirm(false)}
          onConfirm={() =>
            save(
              a,
              `Scheduled: shows from ${fmtWhen(a.starts)} and hides itself on ${fmtWhen(a.ends)}.`,
            )
          }
        />
      )}
      {toast}
    </div>
  );
}
