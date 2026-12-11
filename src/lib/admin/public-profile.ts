// Demo mode only: fills the sample people pages with what the live site already publishes,
// so the editor preview shows a real biography, contacts and recent insights instead of placeholders.

import { API_BASE_URL } from "@/lib/env";
import { getFooterOffices } from "@/lib/admin/content";
import type { SitePage } from "@/lib/admin/pages";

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
  practiceAreas: { title: string }[];
};

/** Everyone on the live site's Our People page, most senior first. Empty if the API can't be reached. */
export async function fetchPublicPeople(): Promise<PublicPerson[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/people?pageSize=50`);
    if (!res.ok) return [];
    const body = (await res.json()) as { data: PublicPerson[] };
    return body.data;
  } catch {
    return [];
  }
}

// Pages we have already filled, so edits made in the editor aren't overwritten on the next load.
const filled = new Set<string>();

export async function fillFromPublicSite(page: SitePage) {
  if (filled.has(page.id)) return;
  filled.add(page.id);

  await fillFooter(page);
  if (page.kind === "person") {
    await fillPerson(page);
  }
}

async function fillFooter(page: SitePage) {
  const offices = await getFooterOffices();
  for (const section of page.sections) {
    if (section.shared === "footer") {
      section.items = offices.map((office) => ({
        title: office.name,
        text: `${office.address}\n${office.phone}`,
      }));
    }
  }
}

async function fillPerson(page: SitePage) {
  let profile: PublicProfile;
  try {
    const res = await fetch(`${API_BASE_URL}/people/${page.id}`);
    if (!res.ok) return;
    const body = (await res.json()) as { data: PublicProfile };
    profile = body.data;
  } catch {
    // Offline or the API is waking up: keep the sample text.
    return;
  }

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
