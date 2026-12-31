// Shared blocks against the real API. Most live in the site settings document (/admin/settings): the menu,
// top bar, newsletter signup, closing banner and announcement bar. Each save writes the settings draft and
// publishes it, since a shared block has no page of its own to publish from. Offices and FAQs are their own
// records (/admin/content/offices, /admin/content/faqs).

import {
  adminJson,
  publishDoc,
  saveDoc,
  type Editable,
  type Page,
} from "@/lib/admin/api";
import type {
  Announcement,
  Faq,
  FaqPlace,
  MenuItem,
  OfficeEntry,
  SimpleBlock,
} from "@/lib/admin/content";
import type { SystemPages } from "@/lib/api/schemas";
import { NotConnectedError } from "@/lib/admin/data";

type Link = {
  label: string;
  href: string;
  kind: "internal" | "external" | "action";
};
type Settings = Editable & Record<string, unknown>;

const SETTINGS = "/admin/settings";
const json = (body: unknown) => JSON.stringify(body);

async function getSettings() {
  const { data } = await adminJson<{ data: Settings }>(SETTINGS, {
    fresh: true,
  });
  return data;
}

/** Changes the settings document, saves it and publishes it. */
async function changeSettings(change: (doc: Settings) => void) {
  const doc = await getSettings();
  change(doc);
  await saveDoc<Settings>(SETTINGS, doc);
  await publishDoc(SETTINGS, { note: "Shared block" });
}

export type ContactEntry = {
  key: string;
  label: string;
  email: string;
};

export async function getLiveContactDirectory(): Promise<ContactEntry[]> {
  const doc = await getSettings();
  const directory = doc.contactDirectory as
    | { key: string; label: string; email?: string }[]
    | undefined;
  return (directory ?? []).map((entry) => ({
    key: entry.key,
    label: entry.label,
    email: entry.email ?? "",
  }));
}

export async function saveLiveContactDirectory(list: ContactEntry[]) {
  await changeSettings((doc) => {
    doc.contactDirectory = list.map((entry) => ({
      key: entry.key,
      label: entry.label,
      ...(entry.email.trim() ? { email: entry.email.trim() } : {}),
    }));
  });
  return list;
}

/** Each system page text is its own field in the settings document. The public /site groups them as systemPages. */
const SYSTEM_PAGE_FIELDS = {
  notFound: "notFoundPage",
  unsubscribe: "unsubscribePage",
  search: "searchPage",
  mandate: "mandatePage",
} as const satisfies Record<keyof SystemPages, string>;
const systemPageKeys = Object.keys(SYSTEM_PAGE_FIELDS) as (keyof SystemPages)[];

export async function getLiveSystemPages(): Promise<SystemPages> {
  const doc = await getSettings();
  return Object.fromEntries(
    systemPageKeys.map((key) => [key, doc[SYSTEM_PAGE_FIELDS[key]] ?? null]),
  ) as SystemPages;
}

export async function saveLiveSystemPages(pages: SystemPages) {
  await changeSettings((doc) => {
    for (const key of systemPageKeys) {
      if (pages[key] !== undefined) doc[SYSTEM_PAGE_FIELDS[key]] = pages[key];
    }
  });
  return pages;
}

function linkKind(href: string): Link["kind"] {
  if (href.startsWith("action:")) return "action";
  if (/^https?:\/\//.test(href)) return "external";
  return "internal";
}

const toLink = (label: string, href: string): Link => ({
  label,
  href,
  kind: linkKind(href),
});

// --- Simple blocks -----------------------------------------------------------------------------------------

/** Each simple block's fields and where they live in the settings document. */
const SIMPLE_FIELDS: Record<
  string,
  { key: string; label: string; path: string; long?: boolean }[]
> = {
  "top-bar": [
    { key: "phone", label: "Phone", path: "phone" },
    { key: "email", label: "Email", path: "email" },
    // In the order the site shows the icons.
    { key: "instagram", label: "Instagram", path: "socials.instagram" },
    { key: "facebook", label: "Facebook", path: "socials.facebook" },
    { key: "x", label: "X (Twitter)", path: "socials.x" },
    { key: "linkedin", label: "LinkedIn", path: "socials.linkedin" },
    { key: "youtube", label: "YouTube", path: "socials.youtube" },
  ],

  newsletter: [
    { key: "headline", label: "Headline", path: "newsletter.title" },
    {
      key: "privacy",
      label: "Privacy line",
      path: "newsletter.note",
      long: true,
    },
    {
      key: "success",
      label: "After signing up",
      path: "newsletter.successMessage",
      long: true,
    },
  ],
  "closing-banner": [
    { key: "headline", label: "Headline", path: "contactCallout.title" },
    { key: "text", label: "Text", path: "contactCallout.text", long: true },
    { key: "button", label: "Button", path: "contactCallout.primaryCta.label" },
  ],
};

function readPath(doc: Record<string, unknown>, path: string) {
  let value: unknown = doc;
  for (const part of path.split(".")) {
    value =
      value && typeof value === "object"
        ? (value as Record<string, unknown>)[part]
        : undefined;
  }
  return value == null ? "" : String(value);
}

function writePath(doc: Record<string, unknown>, path: string, value: string) {
  const parts = path.split(".");
  let target = doc;
  for (const part of parts.slice(0, -1)) {
    target[part] ??= {};
    target = target[part] as Record<string, unknown>;
  }
  // Empty optional text goes back as null, the way the API stores "not set".
  target[parts.at(-1)!] = value.trim() === "" ? null : value;
}

export async function getLiveSimpleBlock(
  slug: string,
): Promise<SimpleBlock | null> {
  const fields = SIMPLE_FIELDS[slug];
  if (!fields) throw new NotConnectedError("This block");
  const doc = await getSettings();
  return {
    slug,
    fields: fields.map((f) => ({
      key: f.key,
      label: f.label,
      long: f.long,
      value: readPath(doc, f.path),
    })),
  };
}

export async function saveLiveSimpleBlock(block: SimpleBlock) {
  const fields = SIMPLE_FIELDS[block.slug];
  if (!fields) throw new NotConnectedError("This block");
  await changeSettings((doc) => {
    for (const f of fields) {
      const value = block.fields.find((x) => x.key === f.key)?.value;
      if (value !== undefined) writePath(doc, f.path, value);
    }
  });
  return getLiveSimpleBlock(block.slug);
}

// --- Menu --------------------------------------------------------------------------------------------------

type ApiMenuItem = Link & {
  dropdown: "about" | "insightCategories" | null;
  children: Link[];
};
type ApiMenu = { items: ApiMenuItem[]; button: Link | null } | null;

let menuIds = 0;
const menuId = () => `menu-${++menuIds}`;

/** The menu as the editor shows it. Null in settings means the site's built-in menu: start from `builtIn`. */
export async function getLiveMenu(builtIn: MenuItem[]): Promise<MenuItem[]> {
  const menu = (await getSettings()).menu as ApiMenu;
  if (!menu) return builtIn;
  const items: MenuItem[] = menu.items.map((item) => ({
    id: menuId(),
    label: item.label,
    href: item.href,
    children: item.children.map((child) => ({
      id: menuId(),
      label: child.label,
      href: child.href,
      children: [],
    })),
  }));
  if (menu.button) {
    items.push({
      id: menuId(),
      label: menu.button.label,
      href: menu.button.href,
      button: true,
      children: [],
    });
  }
  return items;
}

export async function saveLiveMenu(items: MenuItem[]) {
  await changeSettings((doc) => {
    const old = (doc.menu as ApiMenu)?.items ?? [];
    const button = items.find((item) => item.button);
    doc.menu = {
      items: items
        .filter((item) => !item.button)
        .map((item) => ({
          ...toLink(item.label, item.href),
          // Automatic dropdowns (About sections, insight categories) stay with the item they were on.
          dropdown: old.find((o) => o.label === item.label)?.dropdown ?? null,
          children: item.children.map((child) =>
            toLink(child.label, child.href),
          ),
        })),
      button: button ? toLink(button.label, button.href) : null,
    };
  });
  return items;
}

// --- Announcement bar --------------------------------------------------------------------------------------

type ApiAnnouncement = {
  show: boolean;
  text: string;
  link: Link | null;
  startsAt: string | null;
  endsAt: string | null;
  colour: "black" | "slate";
  dismissible: boolean;
} | null;

/** A UTC time from the API as the local "YYYY-MM-DDTHH:MM" a date input shows, so saving it back changes nothing. */
function toLocalInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function getLiveAnnouncement(
  fallback: Announcement,
): Promise<Announcement> {
  const a = (await getSettings()).announcement as ApiAnnouncement;
  if (!a) return { ...fallback, enabled: false };
  return {
    text: a.text,
    linkLabel: a.link?.label ?? "",
    linkTo: a.link?.href ?? "",
    enabled: a.show,
    // The editor's date inputs take local time as "YYYY-MM-DDTHH:MM"; the API keeps UTC.
    starts: toLocalInput(a.startsAt),
    ends: toLocalInput(a.endsAt),
    colour: a.colour,
    dismissible: a.dismissible,
  };
}

export async function saveLiveAnnouncement(a: Announcement) {
  await changeSettings((doc) => {
    doc.announcement = {
      show: a.enabled,
      text: a.text,
      link: a.linkLabel && a.linkTo ? toLink(a.linkLabel, a.linkTo) : null,
      startsAt: a.starts ? new Date(a.starts).toISOString() : null,
      endsAt: a.ends ? new Date(a.ends).toISOString() : null,
      colour: a.colour,
      dismissible: a.dismissible,
    };
  });
  return a;
}

// --- Offices -----------------------------------------------------------------------------------------------

type ApiOffice = Editable & {
  name: string;
  address: string;
  email: string | null;
  phone: string | null;
  directionsUrl: string | null;
  [key: string]: unknown;
};

const OFFICES = "/admin/content/offices";
const officeDocs = new Map<string, ApiOffice>();

async function listOffices() {
  const { data } = await adminJson<Page<ApiOffice>>(OFFICES, {
    query: { pageSize: 50 },
    fresh: true,
  });
  for (const office of data) officeDocs.set(office.id, office);
  return data;
}

export async function getLiveFooterOffices(): Promise<OfficeEntry[]> {
  return (await listOffices()).map((o) => ({
    id: o.id,
    name: o.name,
    address: o.address,
    email: o.email ?? "",
    phone: o.phone ?? "",
    map: o.directionsUrl ?? "",
  }));
}

/** Saves changed offices, adds new ones and moves removed ones to Trash. Each change is published. */
export async function saveLiveFooterOffices(list: OfficeEntry[]) {
  await listOffices();
  const fields = (o: OfficeEntry) => ({
    name: o.name,
    address: o.address,
    email: o.email || null,
    phone: o.phone || null,
    directionsUrl: o.map || null,
  });

  for (const office of list) {
    const existing = officeDocs.get(office.id);
    if (!existing) {
      const { data } = await adminJson<{ data: ApiOffice }>(OFFICES, {
        method: "POST",
        body: json(fields(office)),
      });
      await publishDoc(`${OFFICES}/${data.id}`);
      continue;
    }
    const changes = fields(office);
    const next: ApiOffice = { ...existing, ...changes };
    const changed = Object.entries(changes).some(
      ([key, value]) => existing[key] !== value,
    );
    if (changed) {
      await saveDoc(
        `${OFFICES}/${office.id}`,
        next,
        ["status", "order"],
        "PATCH",
      );
      await publishDoc(`${OFFICES}/${office.id}`);
    }
  }
  for (const id of officeDocs.keys()) {
    if (!list.some((o) => o.id === id)) {
      await adminJson(`${OFFICES}/${id}`, { method: "DELETE" });
    }
  }
  return getLiveFooterOffices();
}

// --- FAQs --------------------------------------------------------------------------------------------------

type ApiPlace =
  | "home"
  | "about"
  | "practice-areas"
  | "people"
  | "insights"
  | "careers"
  | "offices"
  | "faq"
  | "discuss-a-mandate"
  | "privacy";
type ApiFaq = Editable & {
  question: string;
  answer: string;
  showOn: ApiPlace[] | null;
  status: "draft" | "published";
  [key: string]: unknown;
};

const FAQS = "/admin/content/faqs";

export const PLACES: Record<FaqPlace, ApiPlace> = {
  Home: "home",
  "About Us": "about",
  "Practice area pages": "practice-areas",
  "Our People": "people",
  "Insights & News": "insights",
  "Discuss a Mandate": "discuss-a-mandate",
  Careers: "careers",
  "Our Offices": "offices",
  FAQs: "faq",
  Privacy: "privacy",
};
const ALL_PLACES = Object.keys(PLACES) as FaqPlace[];

const faqDocs = new Map<string, ApiFaq>();

function toFaq(f: ApiFaq): Faq {
  faqDocs.set(f.id, f);
  const shownOn =
    f.showOn === null
      ? ALL_PLACES
      : ALL_PLACES.filter((place) => {
          const key = PLACES[place];
          return key ? f.showOn!.includes(key) : false;
        });
  return {
    id: f.id,
    question: f.question,
    answer: f.answer,
    shownOn,
    live: f.status === "published",
  };
}

export async function listLiveFaqs() {
  const { data } = await adminJson<Page<ApiFaq>>(FAQS, {
    query: { pageSize: 50 },
    fresh: true,
  });
  return data.map(toFaq);
}

export async function saveLiveFaq(
  input: Omit<Faq, "id" | "live"> & { id?: string },
) {
  const existing = input.id ? faqDocs.get(input.id) : undefined;
  // Places the editor doesn't list (About, Our People, …) are kept.
  const others = (existing?.showOn ?? []).filter(
    (p) => !Object.values(PLACES).includes(p),
  );
  const everywhere = input.shownOn.length === ALL_PLACES.length;
  const showOn = everywhere
    ? null
    : [...others, ...input.shownOn.map((place) => PLACES[place])];

  let id = input.id;
  if (existing) {
    await saveDoc(
      `${FAQS}/${existing.id}`,
      { ...existing, question: input.question, answer: input.answer, showOn },
      ["status", "order"],
      "PATCH",
    );
  } else {
    const { data } = await adminJson<{ data: ApiFaq }>(FAQS, {
      method: "POST",
      body: json({ question: input.question, answer: input.answer, showOn }),
    });
    id = data.id;
  }
  await publishDoc(`${FAQS}/${id}`);
  const { data } = await adminJson<{ data: ApiFaq }>(`${FAQS}/${id}`, {
    fresh: true,
  });
  return toFaq(data);
}

export async function deleteLiveFaq(id: string) {
  await adminJson(`${FAQS}/${id}`, { method: "DELETE" });
}
