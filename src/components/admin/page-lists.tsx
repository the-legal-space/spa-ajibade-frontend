"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownUp, Plus } from "lucide-react";
import { can } from "@/lib/admin/api";
import {
  ROLES,
  createPerson,
  createPracticeArea,
  orderContent,
} from "@/lib/admin/content-live";
import { DEMO } from "@/lib/admin/demo";
import type { SectionField } from "@/lib/admin/fields";
import {
  createCustomPage,
  createLegalPage,
  listLegalSections,
} from "@/lib/admin/more-pages-live";
import {
  createPage,
  listOtherPages,
  listPages,
  slugify,
  type PageKind,
  type PersonGroup,
  type SitePage,
} from "@/lib/admin/pages";
import { useAdminAuth } from "@/components/admin/auth";
import { FieldList } from "@/components/admin/field-input";
import { OrderDialog } from "@/components/admin/order-dialog";
import { PageEditor, PageStatus } from "@/components/admin/page-editor";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  Segmented,
  Table,
  errorText,
  fmtAgo,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const EDIT_BASE: Record<PageKind, string> = {
  "practice-area": "/admin/practice-areas/edit/",
  person: "/admin/people/edit/",
  legal: "/admin/legal/edit/",
  page: "/admin/pages/edit/",
};
/** The editor for a page, under its own sidebar section so the sidebar and breadcrumb stay right. */
export const editHref = (p: Pick<SitePage, "id" | "kind">) =>
  `${EDIT_BASE[p.kind]}?id=${encodeURIComponent(p.id)}`;

/** "Landing page | All …" switch used by Practice Areas, Our People, Insights and Careers. */
export function LandingTabs<T extends string>({
  landingId,
  tabs,
  value,
  onChange,
  children,
}: {
  landingId: string;
  tabs: { value: T; label: string }[];
  value: T | "landing";
  onChange: (v: T | "landing") => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="mt-4">
        <Segmented
          options={[
            { value: "landing" as T | "landing", label: "Landing page" },
            ...tabs,
          ]}
          value={value}
          onChange={onChange}
        />
      </div>
      <div className="mt-4">
        {value === "landing" ? <PageEditor id={landingId} variant="outline" heading="Landing page" /> : children}
      </div>
    </>
  );
}

/* Practice Areas */

export function PracticeAreasView() {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(
    () => listPages("practice-area"),
    [],
    "pages:practice-area",
  );
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<"add" | "order" | null>(null);
  const [toast, showToast] = useToast();
  const rows = (data ?? []).filter((page) =>
    page.title.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <div>
      <PageHeader
        title="Practice Areas"
        chip={<CountChip>{data?.length ?? "…"} areas</CountChip>}
        meta="Each area has its own page"
        actions={
          <ListButtons
            canOrder={can(user, "publish_pages") && !DEMO}
            addLabel="Add practice area"
            onOrder={() => setDialog("order")}
            onAdd={() => setDialog("add")}
          />
        }
      />
      <LandingTabs
        landingId="practice-landing"
        tabs={[{ value: "all", label: "All practice areas" }]}
        value={tab}
        onChange={setTab}
      >
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search practice areas"
        />
        <LoadState
          loading={loading && !data}
          error={error}
          onRetry={reload}
          label="practice areas"
        />
        {data && (
          <div className="mt-4">
            <Table head={["Practice area", "Key contacts", "Posts", "Status"]}>
              {rows.map((page) => (
                <RowLink
                  key={page.id}
                  href={editHref(page)}
                  cells={[
                    page.title,
                    page.meta?.contacts || "—",
                    page.meta?.posts ?? "—",
                    <PageStatus key="status" page={page} />,
                  ]}
                />
              ))}
              {!rows.length && (
                <EmptyRow colSpan={4}>
                  {q ? `No practice area matches “${q}”.` : "No areas yet."}
                </EmptyRow>
              )}
            </Table>
          </div>
        )}
      </LandingTabs>
      {dialog === "add" && <NewPracticeArea onClose={() => setDialog(null)} />}
      {dialog === "order" && data && (
        <OrderDialog
          title="Order of the practice areas"
          items={data.map(({ id, title }) => ({ id, name: title }))}
          onClose={() => setDialog(null)}
          onSave={async (ids) => {
            await orderContent("practice-area", ids);
            setDialog(null);
            showToast("The new order is live.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

function ListButtons({
  canOrder,
  addLabel,
  onOrder,
  onAdd,
}: {
  canOrder: boolean;
  addLabel: string;
  onOrder: () => void;
  onAdd: () => void;
}) {
  return (
    <>
      {canOrder && (
        <Button onClick={onOrder}>
          <ArrowDownUp className="size-4" aria-hidden /> Change the order
        </Button>
      )}
      <Button variant="primary" onClick={onAdd}>
        <Plus className="size-4" aria-hidden /> {addLabel}
      </Button>
    </>
  );
}

/** A dialog that makes a new page, then opens it. */
function CreateDialog({
  title,
  action,
  disabled,
  create,
  onClose,
  children,
}: {
  title: string;
  action: string;
  disabled: boolean;
  create: () => Promise<string>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      router.push(await create());
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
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
          <Button variant="primary" disabled={busy || disabled} onClick={go}>
            {action}
          </Button>
        </>
      }
    >
      {children}
      <p className="mt-4 text-xs text-stone">
        It starts as a draft. Nothing is public until it&apos;s published.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </Dialog>
  );
}

const valueOf = (fields: SectionField[], key: string) =>
  fields.find((field) => field.key === key)?.value ?? "";

function NewPracticeArea({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [fields, setFields] = useState<SectionField[]>([
    {
      key: "contacts",
      label: "Key contacts (optional)",
      type: "pick",
      from: "people",
      limit: 6,
      value: "[]",
      hint: "The first one is the main contact.",
    },
  ]);
  return (
    <CreateDialog
      title="New practice area"
      action="Create the page"
      disabled={!title.trim()}
      onClose={onClose}
      create={async () => {
        const name = title.trim();
        const contacts = JSON.parse(valueOf(fields, "contacts")) as string[];
        return editHref(
          DEMO
            ? await createPage("practice-area", {
                title: name,
                slug: slugify(name),
              })
            : await createPracticeArea(name, contacts),
        );
      }}
    >
      <Field
        label="Name"
        hint={
          title
            ? `spaajibade.com/practice-areas/${slugify(title)}/`
            : "The rest of the page is filled in from the template."
        }
      >
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="For example: Aviation"
          className={`${inputClass} mb-4`}
        />
      </Field>
      <FieldList fields={fields} onChange={setFields} />
    </CreateDialog>
  );
}

/* Our People */

const GROUPS: PersonGroup[] = [
  "Management",
  "Partners",
  "Associates",
  "Consultants",
];

const initials = (name: string) =>
  name
    .replace(/^(Dr|Mr|Mrs|Ms|Prof)\.? /, "")
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

export function PeopleView() {
  const { user } = useAdminAuth();
  const { data, error, loading, reload } = useAsync(
    () => listPages("person"),
    [],
    "pages:person",
  );
  const [tab, setTab] = useState<"all" | "landing">("all");
  const [group, setGroup] = useState<PersonGroup | "all" | "off">("all");
  const [q, setQ] = useState("");
  const [dialog, setDialog] = useState<"add" | "order" | null>(null);
  const [toast, showToast] = useToast();
  // Someone who may only edit their own profile sees just that one.
  const everyone = can(user, "edit_any_profile");
  const needle = q.trim().toLowerCase();
  const people = (data ?? []).filter(
    (page) => everyone || !user?.person || page.id.endsWith(user.person),
  );
  // The group chips count who the website shows under each tab; former staff have their own chip.
  const onSite = (page: SitePage) => page.status !== "draft" && !page.badge;
  const groupsOf = (page: SitePage) =>
    (page.meta?.groups ?? page.meta?.group ?? "").split(", ");
  const inChip = (page: SitePage, chip: typeof group) =>
    chip === "all"
      ? true
      : chip === "off"
        ? !onSite(page)
        : onSite(page) && groupsOf(page).includes(chip);
  const rows = people.filter(
    (page) =>
      inChip(page, group) &&
      `${page.title} ${page.meta?.title} ${page.meta?.areas}`
        .toLowerCase()
        .includes(needle),
  );
  const offCount = people.filter((page) => !onSite(page)).length;
  return (
    <div>
      <PageHeader
        title="Our People"
        chip={<CountChip>{data ? people.length : "…"} profiles</CountChip>}
        actions={
          everyone && (
            <ListButtons
              canOrder={can(user, "publish_pages") && !DEMO}
              addLabel="Add person"
              onOrder={() => setDialog("order")}
              onAdd={() => setDialog("add")}
            />
          )
        }
      />
      <LandingTabs
        landingId="people-landing"
        tabs={[{ value: "all", label: "All people" }]}
        value={tab}
        onChange={setTab}
      >
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search by name, title or practice area"
        />
        <div className="mt-4">
          <Chips
            options={[
              { value: "all" as const, label: `All (${people.length})` },
              ...GROUPS.map((name) => ({
                value: name,
                label: `${name} (${people.filter((page) => inChip(page, name)).length})`,
              })),
              ...(offCount
                ? [{ value: "off" as const, label: `Not on the website (${offCount})` }]
                : []),
            ]}
            value={group}
            onChange={setGroup}
          />
        </div>
        <LoadState
          loading={loading && !data}
          error={error}
          onRetry={reload}
          label="people"
        />
        {data && (
          <div className="mt-4">
            <Table
              head={["Name", "Group", "Title", "Practice areas", "Status"]}
            >
              {rows.map((page) => (
                <RowLink
                  key={page.id}
                  href={editHref(page)}
                  cells={[
                    <span key="name" className="flex items-center gap-3">
                      {page.meta?.photo ? (
                        <img
                          src={page.meta.photo}
                          alt=""
                          className="size-8 shrink-0 rounded-full bg-[#eceef2] object-cover object-top"
                        />
                      ) : (
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#526d80] text-xs font-semibold text-white">
                          {initials(page.title)}
                        </span>
                      )}
                      {page.title}
                    </span>,
                    page.meta?.groups ?? page.meta?.group,
                    page.meta?.title,
                    page.meta?.areas || "—",
                    <PageStatus key="status" page={page} />,
                  ]}
                />
              ))}
              {!rows.length && <EmptyRow colSpan={5}>Nobody matches.</EmptyRow>}
            </Table>
          </div>
        )}
      </LandingTabs>
      {dialog === "add" && <NewPerson onClose={() => setDialog(null)} />}
      {dialog === "order" && data && (
        <OrderDialog
          title="Order of the people"
          items={data.map(({ id, title, meta }) => ({
            id,
            name: title,
            hint: meta?.group,
          }))}
          onClose={() => setDialog(null)}
          onSave={async (ids) => {
            await orderContent("person", ids);
            setDialog(null);
            showToast("The new order is saved.");
            reload();
          }}
        />
      )}
      {toast}
    </div>
  );
}

const NEW_PERSON: SectionField[] = [
  {
    key: "honorific",
    label: "Title (optional)",
    type: "choice",
    value: "",
    options: ["Dr.", "Mr.", "Mrs.", "Ms.", "Prof."].map((t) => [t, t]),
  },
  { key: "firstName", label: "First name", type: "text", value: "" },
  { key: "lastName", label: "Last name", type: "text", value: "" },
  {
    key: "postNominals",
    label: "Letters after the name (optional)",
    type: "text",
    value: "",
    hint: "For example SAN, FCIArb.",
  },
  {
    key: "role",
    label: "Role",
    type: "choice",
    value: "associate",
    options: ROLES.map(([role, name]) => [role, name]),
  },
  { key: "email", label: "Email (optional)", type: "text", value: "" },
  {
    key: "practiceAreas",
    label: "Practice areas",
    type: "pick",
    from: "areas",
    value: "[]",
  },
  {
    key: "photo",
    label: "Portrait",
    type: "image",
    value: "",
    hint: "Initials show until there is one.",
  },
];

function NewPerson({ onClose }: { onClose: () => void }) {
  const [fields, setFields] = useState(NEW_PERSON);
  const value = (key: string) => valueOf(fields, key);
  return (
    <CreateDialog
      title="New person"
      action="Create the profile"
      disabled={!value("firstName").trim() || !value("lastName").trim()}
      onClose={onClose}
      create={async () => {
        if (!DEMO) {
          return editHref(
            await createPerson({
              honorific: value("honorific"),
              firstName: value("firstName"),
              lastName: value("lastName"),
              postNominals: value("postNominals"),
              role: value("role"),
              email: value("email"),
              practiceAreas: JSON.parse(value("practiceAreas")),
              photo: value("photo") || null,
            }),
          );
        }
        const role = ROLES.find(([key]) => key === value("role"))!;
        const name = `${value("firstName")} ${value("lastName")}`.trim();
        return editHref(
          await createPage("person", {
            title: name,
            slug: slugify(name),
            meta: { title: role[1], group: role[2], areas: "" },
          }),
        );
      }}
    >
      <FieldList fields={fields} onChange={setFields} />
    </CreateDialog>
  );
}

/* Terms & Privacy and Other pages */

export function PageListView({
  kind,
  title,
  meta,
  newLabel,
  intro,
}: {
  kind: PageKind | "other";
  title: string;
  meta: string;
  newLabel: string;
  intro: string;
}) {
  const { data, error, loading, reload } = useAsync(
    () => (kind === "other" ? listOtherPages() : listPages(kind)),
    [kind],
    `pages:${kind}`,
  );
  const [adding, setAdding] = useState(false);
  const closeDialog = () => setAdding(false);
  return (
    <div>
      <PageHeader
        title={title}
        chip={<CountChip>{data?.length ?? "…"} pages</CountChip>}
        meta={meta}
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> {newLabel}
          </Button>
        }
      />
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="pages"
      />
      {data && (
        <div className="mt-7">
          <Table
            head={["Page", "Sections", "Last updated", "Address", "Status"]}
            footer={
              <p className="border-t border-[#e4e7ec] px-5 py-3 text-xs text-stone">
                {intro}
              </p>
            }
          >
            {data.map((page) => (
              <RowLink
                key={page.id}
                href={editHref(page)}
                cells={[
                  page.title,
                  // A page kept as one block of text has no count; a dash is truer than 0.
                  Number(page.meta?.sections ?? page.sections.length) || "—",
                  fmtAgo(page.publishedAt),
                  <span key="address" className="text-sm text-stone">
                    spaajibade.com{page.path}
                  </span>,
                  <PageStatus key="status" page={page} />,
                ]}
              />
            ))}
          </Table>
        </div>
      )}
      {adding &&
        (kind === "legal" ? (
          <NewLegalPage pages={data ?? []} onClose={closeDialog} />
        ) : (
          <NewCustomPage onClose={closeDialog} />
        ))}
    </div>
  );
}

const TEMPLATES = [
  ["blank", "Blank", "Add sections one by one"],
  ["landing", "Event or campaign", "Header, details, agenda, speakers, button"],
  ["legal", "Plain text", "One long text, like a policy"],
] as const;

export function NewCustomPage({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [template, setTemplate] =
    useState<(typeof TEMPLATES)[number][0]>("landing");
  return (
    <CreateDialog
      title="New page"
      action="Create the page"
      disabled={!name.trim()}
      onClose={onClose}
      create={async () => {
        const title = name.trim();
        return editHref(
          DEMO
            ? await createPage("page", { title, slug: slugify(title) })
            : await createCustomPage(title, template),
        );
      }}
    >
      <Field
        label="Page name"
        hint={name ? `spaajibade.com/${slugify(name)}/` : undefined}
      >
        <input
          autoFocus
          maxLength={200}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="For example: 19th Annual Business Luncheon"
          className={inputClass}
        />
      </Field>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Start from</legend>
        <div className="mt-2 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
          {TEMPLATES.map(([value, label, about]) => (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 px-4 py-2.5 hover:bg-[#f5f7fa]"
            >
              <input
                type="radio"
                name="template"
                checked={template === value}
                onChange={() => setTemplate(value)}
                className="size-4 accent-cobalt"
              />
              <span className="text-[15px]">
                {label}
                <span className="block text-xs text-stone">{about}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </CreateDialog>
  );
}

function NewLegalPage({
  pages,
  onClose,
}: {
  pages: SitePage[];
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [template, setTemplate] = useState<"blank" | "cookie_policy">("blank");
  const [copyFrom, setCopyFrom] = useState("");
  const [section, setSection] = useState("");
  const [into, setInto] = useState("1");
  const { data: sections } = useAsync(
    () => (copyFrom ? listLegalSections(copyFrom) : Promise.resolve([])),
    [copyFrom],
  );
  const key = slugify(title).slice(0, 40).replace(/-$/, "");
  // Only the text of a page that's live can be copied.
  const sources = pages.filter((page) => page.status !== "draft");
  return (
    <CreateDialog
      title="New legal page"
      action="Create the page"
      disabled={!key || (!!copyFrom && (!section || !(Number(into) > 0)))}
      onClose={onClose}
      create={async () => {
        const name = title.trim();
        if (DEMO) {
          return editHref(
            await createPage("legal", { title: name, slug: key }),
          );
        }
        const id = await createLegalPage({
          title: name,
          key,
          template,
          copy: copyFrom
            ? {
                from: copyFrom.replace(/^legal-/, ""),
                section,
                into: Number(into),
              }
            : undefined,
        });
        return editHref({ id, kind: "legal" });
      }}
    >
      <Field label="Title" hint={key ? `spaajibade.com/${key}/` : undefined}>
        <input
          autoFocus
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="For example: Cookie Policy"
          className={inputClass}
        />
      </Field>
      <div className="mt-4 flex items-center justify-between gap-3 text-sm font-medium">
        Start from
        <Segmented
          value={template}
          onChange={setTemplate}
          options={[
            { value: "blank", label: "Blank" },
            { value: "cookie_policy", label: "Cookie policy" },
          ]}
        />
      </div>
      {!DEMO && (
        <Field label="Copy a section from another page (optional)">
          <select
            value={copyFrom}
            onChange={(e) => {
              setCopyFrom(e.target.value);
              setSection("");
            }}
            className={inputClass}
          >
            <option value="">No, thanks</option>
            {sources.map((page) => (
              <option key={page.id} value={page.id}>
                {page.title}
              </option>
            ))}
          </select>
        </Field>
      )}
      {copyFrom && (
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Which section">
            <select
              value={section}
              onChange={(e) => setSection(e.target.value)}
              className={inputClass}
            >
              <option value="">Choose one</option>
              {sections?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Into section">
            <input
              type="number"
              min={1}
              value={into}
              onChange={(e) => setInto(e.target.value)}
              className={inputClass}
            />
          </Field>
        </div>
      )}
      <p className="mt-4 text-xs text-stone">
        It&apos;s hidden from search engines at first, and isn&apos;t in the
        footer until you add it there.
      </p>
    </CreateDialog>
  );
}
