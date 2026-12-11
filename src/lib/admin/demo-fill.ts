// Demo mode only: fills the sample pages with real content so the editor shows what the site really says.
// Profiles, insights, people and practice areas come from the live site's public API; shared blocks
// (menu, footer, FAQs, banners) come from the admin's own block data.

import { API_BASE_URL } from "@/lib/env";
import {
  getFooterOffices,
  getMenu,
  getSimpleBlock,
  listFaqs,
} from "@/lib/admin/content";
import type {
  PersonGroup,
  Section,
  SectionField,
  SitePage,
} from "@/lib/admin/pages";

type Item = { title: string; text?: string; image?: string };

type PublicProfile = {
  displayName: string;
  roleLabel: string | null;
  bio: string | null;
  email: string | null;
  linkedinUrl: string | null;
  photo: { url: string; alt: string } | null;
  practiceAreas: { title: string }[];
  recentPublications: { title: string; excerpt: string | null }[];
};

export type PublicPerson = {
  slug: string;
  displayName: string;
  roleLabel: string | null;
  photo: { url: string } | null;
  practiceAreas: { title: string }[];
};

/** Reads a public API list or record. Returns null when the API can't be reached, so callers keep the sample text. */
async function getPublic<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`);
    if (!res.ok) return null;
    const body = (await res.json()) as { data: T };
    return body.data;
  } catch {
    return null;
  }
}

/** Everyone on the live site's Our People page, most senior first. Empty if the API can't be reached. */
export async function fetchPublicPeople(): Promise<PublicPerson[]> {
  const people = await getPublic<PublicPerson[]>("/people?pageSize=50");
  return people ?? [];
}

export function groupForRole(role: string): PersonGroup {
  if (role === "Managing Partner" || role.startsWith("Chief"))
    return "Management";
  if (role.includes("Consultant")) return "Consultants";
  if (role.includes("Partner")) return "Partners";
  return "Associates";
}

// Each page's fill, started once, so edits made in the editor aren't overwritten on the next load.
// Kept as a promise so a screen and the background preload asking at the same time both wait for it.
const fills = new Map<string, Promise<void>>();

export function fillFromPublicSite(page: SitePage) {
  let fill = fills.get(page.id);
  if (!fill) {
    fill = fillPage(page);
    fills.set(page.id, fill);
  }
  return fill;
}

async function fillPage(page: SitePage) {
  for (const section of page.sections) {
    let items: Item[] | null = null;
    if (section.shared) {
      items = await sharedBlockItems(section.shared);
    } else if (section.automatic) {
      items = await automaticItems(section, page);
    }
    if (items) {
      section.items = items;
    }
  }

  if (page.kind === "person") {
    await fillPerson(page);
  }
  await fillHero(page);
}

// Admin page ids and the matching page on the live site.
const LIVE_PAGE_KEYS: Record<string, string> = {
  about: "about",
  "people-landing": "people",
  "practice-landing": "practice-areas",
  "careers-landing": "careers",
};

type PublicHero = {
  title?: string;
  subtitle?: string;
  images?: { url: string; alt: string }[];
};

/** Landing pages: the hero headline, intro and picture the live site shows today. */
async function fillHero(page: SitePage) {
  const key = LIVE_PAGE_KEYS[page.id];
  if (!key) return;

  const livePage = await getPublic<{ hero?: PublicHero }>(`/pages/${key}`);
  const hero = livePage?.hero;
  const section = page.sections.find((s) => s.title === "Hero");
  if (!hero || !section) return;

  if (hero.title) {
    setField(section, "headline", "Headline", "text", hero.title);
    section.summary = `“${hero.title}”`;
  }
  if (hero.subtitle) {
    setField(section, "intro", "Intro", "long", hero.subtitle);
  }
  const image = hero.images?.[0];
  if (image) {
    const name = image.url.split("/").pop() ?? "";
    const field = setField(
      section,
      "image",
      "Image",
      "image",
      `${name} · ${image.alt}`,
    );
    field.src = image.url;
  }
}

/** Updates a field on a section, adding it when the sample page doesn't have it yet. */
function setField(
  section: Section,
  key: string,
  label: string,
  type: SectionField["type"],
  value: string,
) {
  let field = section.fields.find((f) => f.key === key);
  if (!field) {
    field = { key, label, type, value };
    section.fields.push(field);
  }
  field.value = value;
  return field;
}

/** What a shared block shows, taken from the block itself (Library › Shared blocks). */
async function sharedBlockItems(slug: string): Promise<Item[] | null> {
  if (slug === "menu") {
    const menu = await getMenu();
    return menu.map((item) => ({
      title: item.label,
      text: item.children.map((child) => child.label).join(", "),
    }));
  }

  if (slug === "footer") {
    const offices = await getFooterOffices();
    return offices.map((office) => ({
      title: office.name,
      text: `${office.address}\n${office.phone}`,
    }));
  }

  if (slug === "faqs") {
    const faqs = await listFaqs();
    return faqs
      .filter((faq) => faq.live)
      .map((faq) => ({ title: faq.question, text: faq.answer }));
  }

  const block = await getSimpleBlock(slug);
  if (block) {
    return block.fields.map((field) => ({
      title: field.label,
      text: field.value,
    }));
  }

  // Blocks with their own screens (booking settings) keep the outline.
  return null;
}

/** What a section the site fills in by itself would show today. */
async function automaticItems(
  section: Section,
  page: SitePage,
): Promise<Item[] | null> {
  if (
    section.title === "Latest insights" ||
    section.title === "Related insights"
  ) {
    const posts = await getPublic<{ title: string; excerpt: string | null }[]>(
      "/insights?pageSize=3",
    );
    if (!posts) return null;
    return posts.map((post) => ({
      title: post.title,
      text: post.excerpt ?? "",
    }));
  }

  if (section.title === "People grid") {
    const people = await fetchPublicPeople();
    if (people.length === 0) return null;
    return people.map((person) => ({
      title: person.displayName,
      text: person.roleLabel ?? "",
      image: person.photo?.url,
    }));
  }

  if (section.title === "Areas grid") {
    const areas = await getPublic<{ title: string; summary: string | null }[]>(
      "/practice-areas?pageSize=50",
    );
    if (!areas) return null;
    return areas.map((area) => ({
      title: area.title,
      text: area.summary ?? "",
    }));
  }

  if (section.title === "Map") {
    const offices = await getFooterOffices();
    return offices.map((office) => ({
      title: office.name,
      text: office.address,
    }));
  }

  if (section.title === "Contents") {
    const headings = page.sections.filter(
      (other) => !other.shared && !other.automatic,
    );
    return headings.map((other) => ({ title: other.title }));
  }

  if (section.title === "Last updated") {
    const date = new Date(page.publishedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    return [{ title: date, text: "Set when a version is published" }];
  }

  // "Recent insights" on a profile is filled with that person's own posts in fillPerson.
  return null;
}

async function fillPerson(page: SitePage) {
  const profile = await getPublic<PublicProfile>(`/people/${page.id}`);
  if (!profile) return;

  for (const section of page.sections) {
    for (const field of section.fields) {
      if (field.key === "name") {
        field.value = profile.displayName;
      }
      if (field.key === "role" && profile.roleLabel) {
        field.value = profile.roleLabel;
      }
      if (field.key === "bio" && profile.bio) {
        field.value = htmlToText(profile.bio);
      }
      if (field.key === "areas" && profile.practiceAreas.length > 0) {
        field.value = profile.practiceAreas
          .map((area) => area.title)
          .join(", ");
      }
      if (field.key === "email" && profile.email) {
        field.value = profile.email;
      }
      if (field.key === "linkedin" && profile.linkedinUrl) {
        field.value = profile.linkedinUrl;
      }
      if (field.key === "portrait" && profile.photo) {
        field.src = profile.photo.url;
        field.value = `${profile.photo.url.split("/").pop()} · ${profile.photo.alt}`;
      }
    }

    if (section.title === "Recent insights") {
      section.items = profile.recentPublications.map((post) => ({
        title: post.title,
        text: post.excerpt ?? "",
      }));
    }
  }
}

/** The API sends biographies as HTML; the editor field is plain text with blank lines between paragraphs. */
function htmlToText(html: string) {
  const withBreaks = html
    .replace(/<\/p>\s*/gi, "\n\n")
    .replace(/<\/h[1-6]>\s*/gi, "\n")
    .replace(/<\/?ul[^>]*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>\s*/gi, "\n");
  const text = withBreaks.replace(/<[^>]+>/g, "");
  const decoded = text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/&nbsp;/g, " ");
  return decoded.replace(/\n{3,}/g, "\n\n").trim();
}
