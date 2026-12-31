"use client";

import Link from "next/link";
import { useTrailTitle } from "@/components/admin/trail";
import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bell,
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
import { AI_ASSISTANT } from "@/lib/admin/features";
import {
  BLOCKS,
  deleteFaq,
  getAnnouncement,
  getContactDirectory,
  getFooterOffices,
  getSimpleBlock,
  getSystemPages,
  listBlocks,
  listFaqs,
  saveAnnouncement,
  saveContactDirectory,
  saveSimpleBlock,
  saveSystemPages,
  SHOWN_FAQ_PLACES,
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
import { LinkInput } from "@/components/admin/link-picker";
import { SocialIcon } from "@/components/ui/social-icons";
import {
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
};

/** Library › Shared blocks: the pieces that show on many pages. One edit updates every page. */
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
        <ul className="mt-4 grid gap-4 lg:grid-cols-2">
          {data.map((b) => {
            const Icon = ICONS[b.slug] ?? Layers;
            return (
              <li key={b.slug}>
                <Link
                  href={`/admin/blocks/${b.slug}/`}
                  className="group flex h-full items-center gap-4 rounded-2xl border border-[#eceef2] bg-white p-4 transition-colors hover:border-cobalt/40"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
                    <Icon className="size-5" strokeWidth={1.7} aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="text-[16px] font-semibold">
                        {b.title}
                      </span>
                      {b.state === "live" ? (
                        <StatusPill tone="dot">Live</StatusPill>
                      ) : (
                        <StatusPill tone="outline">Off</StatusPill>
                      )}
                    </span>
                    <span className="mt-1 block text-[14px] leading-6 text-[#475467]">
                      {b.text}
                    </span>
                    <span className="mt-0.5 block text-xs text-stone">
                      {b.meta}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-stone transition-transform group-hover:translate-x-0.5"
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

/** Header shared by every block editor: title, "Shared" chip, where it shows and the actions. */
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
  useTrailTitle(b?.title);
  return (
    <PageHeader
      title={b?.title ?? "Block"}
      icon={ICONS[slug]}
      chip={<CountChip>Shared</CountChip>}
      meta={meta ?? b?.meta}
      actions={actions}
    />
  );
}

/** The networks in the order the site shows their icons. */
const SOCIAL_KEYS = [
  "instagram",
  "facebook",
  "x",
  "linkedin",
  "youtube",
] as const;
type SocialKey = (typeof SOCIAL_KEYS)[number];
const isSocial = (key: string): key is SocialKey =>
  (SOCIAL_KEYS as readonly string[]).includes(key);

/** Top bar, Newsletter signup and Closing banner: a few text fields each. */
export function SimpleBlockEditor({ slug }: { slug: string }) {
  const { data, setData, error, loading, reload } = useAsync(
    () => getSimpleBlock(slug),
    [slug],
  );
  // The top bar shows the Lagos office email from Footer and offices when there is one.
  const offices = useAsync(
    () =>
      slug === "top-bar"
        ? getFooterOffices().catch(() => null)
        : Promise.resolve(null),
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

  const set = (key: string, value: string) =>
    draft &&
    setDraft({
      ...draft,
      fields: draft.fields.map((x) => (x.key === key ? { ...x, value } : x)),
    });
  const value = (key: string) =>
    draft?.fields.find((f) => f.key === key)?.value ?? "";
  const lagosEmail =
    offices.data?.find((o) => /lagos/i.test(o.name))?.email || "";

  const input = (f: SimpleBlock["fields"][number], extraHint?: string) => (
    <Field key={f.key} label={f.label} hint={extraHint ?? f.hint}>
      {f.long ? (
        <textarea
          value={f.value}
          rows={2}
          onChange={(e) => set(f.key, e.target.value)}
          className={cn(textareaClass, "resize-y px-3")}
        />
      ) : (
        <input
          value={f.value}
          onChange={(e) => set(f.key, e.target.value)}
          className={inputClass}
        />
      )}
    </Field>
  );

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
      {draft && slug === "top-bar" && (
        <div className="mt-4 space-y-4">
          <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
            <p className="text-sm font-semibold">How it looks on the site</p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink px-4 py-3.5 text-[13px] font-medium text-white">
              <p className="min-w-0 truncate">
                {value("phone")}
                {value("phone") && (lagosEmail || value("email")) && (
                  <span className="px-1.5 text-white/60">|</span>
                )}
                {lagosEmail || value("email")}
              </p>
              <ul className="flex items-center gap-5 text-[#e4e7ec]">
                {SOCIAL_KEYS.map((k) => (
                  <li key={k} className={cn(!value(k) && "opacity-30")}>
                    <SocialIcon name={k} className="size-[18px]" />
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
              <h2 className="mb-4 text-sm font-semibold">Phone and email</h2>
              {draft.fields
                .filter((f) => !isSocial(f.key))
                .map((f) =>
                  input(
                    f,
                    f.key === "email" && lagosEmail
                      ? `The top bar shows the Lagos office email (${lagosEmail}) from Footer and offices. This one is used when that is empty.`
                      : undefined,
                  ),
                )}
            </section>
            <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
              <h2 className="mb-4 text-sm font-semibold">Social icons</h2>
              {draft.fields.filter((f) => isSocial(f.key)).map((f) => input(f))}
              <p className="mt-3 text-xs text-stone">
                The same icons show in the footer. Leave one empty and its icon
                still shows, but does not link anywhere.
              </p>
            </section>
          </div>
        </div>
      )}
      {draft && slug !== "top-bar" && (
        <section className="mt-4 rounded-2xl border border-[#eceef2] bg-white p-4">
          {draft.fields.map((f) => input(f))}
        </section>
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
          className="mt-4"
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
          className="mt-4"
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
        <div className="mt-4">
          <Table head={["Question", "Shows on", "Status", ""]}>
            {faqs.map((f) => (
              <tr
                key={f.id}
                className="border-b border-[#f0f2f5] last:border-0 hover:bg-[#f5f7fa]"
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
                  {f.shownOn.filter((p) => SHOWN_FAQ_PLACES.includes(p)).join(" · ") || (AI_ASSISTANT ? "SPAACO AI only" : "Not shown")}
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
          {AI_ASSISTANT && (
            <p className="mt-4 text-center text-sm text-stone">
              SPAACO AI answers from these FAQs.
            </p>
          )}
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
  // The bar is on for visitors now. Saving a draft would switch it off, so that button is only for a bar that's off.
  const live = !!data?.enabled;
  const turningOff = live && !!a && !a.enabled;
  const later = !!a?.starts && new Date(a.starts).getTime() > Date.now();
  const verb = later ? "Schedule" : "Publish";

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
            {!live && (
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
            )}
            {turningOff ? (
              <Button variant="primary" onClick={() => setConfirm(true)}>
                Turn off
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={!a?.enabled || !!invalid || !a.text.trim()}
                onClick={() => setConfirm(true)}
              >
                {verb}
              </Button>
            )}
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
        <div className="mt-4 space-y-4">
          <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
            <p className="text-sm font-semibold">How it looks on the site</p>
            <div className="mt-3 overflow-hidden rounded-xl border border-[#eceef2]">
              {a.enabled ? (
                <div
                  className={cn(
                    "flex items-center justify-center gap-3 px-4 py-2.5 text-[13px] text-white",
                    a.colour === "black" ? "bg-ink" : "bg-card-blue",
                  )}
                >
                  <span className="min-w-0">{a.text}</span>
                  <span className="shrink-0 underline">{a.linkLabel}</span>
                  {a.dismissible && (
                    <span aria-hidden className="ml-auto">
                      ×
                    </span>
                  )}
                </div>
              ) : (
                <p className="border-b border-dashed border-[#d0d5dd] bg-[#f9fafb] px-4 py-2.5 text-center text-[13px] text-stone">
                  The bar is off, so visitors don&rsquo;t see it. Turn on
                  &ldquo;Show the bar&rdquo; below.
                </p>
              )}
              <div className="bg-ink/95 px-4 py-2 text-[12px] text-white/70">
                Top bar · phone, email and social icons
              </div>
              <div className="px-4 py-3 text-[13px] text-stone">
                Header and menu, then the page
              </div>
            </div>
          </section>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
              <h2 className="mb-4 text-sm font-semibold">Message</h2>
              <Field label="Text">
                <textarea
                  value={a.text}
                  rows={2}
                  onChange={(e) => setA({ ...a, text: e.target.value })}
                  className={cn(textareaClass, "resize-y")}
                />
              </Field>
              <Field label="Link label">
                <input
                  value={a.linkLabel}
                  onChange={(e) => setA({ ...a, linkLabel: e.target.value })}
                  className={inputClass}
                />
              </Field>
              <div className="mt-4">
                <LinkInput
                  label="Link goes to"
                  value={a.linkTo}
                  onChange={(linkTo) => setA({ ...a, linkTo })}
                />
              </div>
            </section>
            <div className="space-y-4">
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
                  <span className="flex rounded-lg bg-[#f2f4f7] p-0.5 text-sm">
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
        </div>
      )}
      {confirm && a && turningOff && (
        <ConfirmPublish
          title="Turn off the announcement bar?"
          text="Visitors stop seeing it. The text and dates are kept for next time."
          changes={[["Shows", "Off"]]}
          action="Turn off"
          onClose={() => setConfirm(false)}
          onConfirm={() => save(a, "The bar is off. Visitors no longer see it.")}
        />
      )}
      {confirm && a && !turningOff && (
        <ConfirmPublish
          title={`${verb} the announcement bar?`}
          text={
            later
              ? "It appears on every page at the start time and hides itself at the end."
              : "It appears on every page now and hides itself at the end."
          }
          changes={[
            ["Shows", `${fmtWhen(a.starts)} → ${fmtWhen(a.ends)}`],
            ["Text", a.text],
          ]}
          action={verb}
          onClose={() => setConfirm(false)}
          onConfirm={() =>
            save(
              a,
              later
                ? `Scheduled: shows from ${fmtWhen(a.starts)} and hides itself on ${fmtWhen(a.ends)}.`
                : `The bar is live. It hides itself on ${fmtWhen(a.ends)}.`,
            )
          }
        />
      )}
      {toast}
    </div>
  );
}
