// Demo mode only: the live site's public data, so sample screens show what visitors see today instead of
// made-up records. Each list is read once per visit. When the public API can't be reached the screens keep
// their built-in samples.

import { API_BASE_URL } from "@/lib/env";

type PublicList<T> = { data: T; meta?: { totalPages?: number; total?: number } };

const cache = new Map<string, Promise<unknown>>();

async function read<T>(path: string): Promise<PublicList<T> | null> {
  try {
    const res = await fetch(`${API_BASE_URL}${path}`);
    if (!res.ok) return null;
    return (await res.json()) as PublicList<T>;
  } catch {
    return null;
  }
}

/** One public record or list, read once. Null when the API can't be reached. */
export function publicData<T>(path: string): Promise<T | null> {
  if (!cache.has(path)) cache.set(path, read<T>(path).then((body) => body?.data ?? null));
  return cache.get(path) as Promise<T | null>;
}

/** Every page of a public list (the API gives at most 50 a page), read once. Null when the API can't be reached. */
export function publicListAll<T>(path: string): Promise<T[] | null> {
  const key = `all:${path}`;
  if (!cache.has(key)) {
    const join = path.includes("?") ? "&" : "?";
    cache.set(
      key,
      (async () => {
        const first = await read<T[]>(`${path}${join}page=1&pageSize=50`);
        if (!first) return null;
        const pages = first.meta?.totalPages ?? 1;
        const rest = await Promise.all(
          Array.from({ length: Math.max(0, pages - 1) }, (_, i) =>
            read<T[]>(`${path}${join}page=${i + 2}&pageSize=50`),
          ),
        );
        return [first, ...rest].flatMap((page) => page?.data ?? []);
      })(),
    );
  }
  return cache.get(key) as Promise<T[] | null>;
}

export type PublicImage = { url: string; alt?: string | null; sizes?: { sm?: string; md?: string; lg?: string } } | null;
export type PublicLinkValue = { label: string; href: string; kind?: string } | null;

export type PublicSite = {
  settings: {
    firmName: string;
    legalDescriptor?: string | null;
    tagline?: string | null;
    foundedYear?: number | null;
    phone?: string | null;
    email?: string | null;
    socials?: Record<string, string | null> | null;
    copyright?: string | null;
    logo?: PublicImage;
    favicon?: PublicImage;
    shareImage?: PublicImage;
    seoDefaults?: { title?: string | null; description?: string | null } | null;
  };
  nav: { label: string; href: string; children: { label: string; href: string }[] }[];
  footer?: {
    links?: { label: string; href: string }[];
    practiceAreas?: { id: string; title: string }[];
    legalLinks?: { label: string; href: string }[];
    copyright?: string | null;
  } | null;
  menuButton: PublicLinkValue;
  announcement: { text?: string; linkLabel?: string; linkTo?: string } | null;
  contactCallout: {
    title?: string;
    text?: string;
    primaryCta?: PublicLinkValue;
    secondaryCta?: PublicLinkValue;
  } | null;
};

export type PublicFaq = { id: string; question: string; answer: string; showOn: string[] | null };
export type PublicOffice = {
  id: string;
  slug: string;
  name: string;
  address: string;
  hours?: string | null;
  phone: string;
  email: string;
  directionsUrl: string | null;
};
export type PublicAward = {
  id: string;
  title: string;
  year: number;
  badge: PublicImage;
  directory: { name: string; slug: string };
  awardedTo: { id: string; displayName: string } | null;
};
export type PublicRecognitions = {
  directories: { id: string; name: string; slug: string }[];
  achievements: PublicAward[];
};
export type PublicPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  type: string;
  categories: string[];
  practiceAreas: { id: string }[];
  author: { type: string; person?: { id: string; displayName: string } | null; name?: string | null } | null;
  coverImage: PublicImage;
  publishedAt: string;
  featured?: boolean;
};
export type PublicJob = { id: string; title: string; office?: string | null };
export type PublicStory = {
  slug: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  summary: string | null;
  cover: PublicImage;
};

export const liveSite = () => publicData<PublicSite>("/site");
export const liveFaqs = () => publicData<PublicFaq[]>("/faqs");
export const liveOffices = () => publicData<PublicOffice[]>("/offices");
/**
 * Every award, directory by directory. `/recognitions` only sends a short list, so each directory's own page
 * is read, as the site's directory pages do.
 */
let allRecognitions: Promise<PublicRecognitions | null> | null = null;
export function liveRecognitions(): Promise<PublicRecognitions | null> {
  allRecognitions ??= (async () => {
    const summary = await publicData<PublicRecognitions>("/recognitions");
    if (!summary) return null;
    const pages = await Promise.all(
      summary.directories.map((directory) =>
        publicData<{ awards?: Omit<PublicAward, "directory">[] }>(`/recognitions/${encodeURIComponent(directory.slug)}`).then(
          (page) => ({ directory, awards: page?.awards ?? null }),
        ),
      ),
    );
    // A directory page that didn't load keeps the awards the short list has for it.
    const achievements = pages.flatMap(({ directory, awards }) =>
      awards
        ? awards.map((award) => ({ ...award, directory: { name: directory.name, slug: directory.slug } }))
        : summary.achievements.filter((award) => award.directory.slug === directory.slug),
    );
    return { directories: summary.directories, achievements: achievements.sort((a, b) => b.year - a.year) };
  })();
  return allRecognitions;
}
export const livePosts = () => publicListAll<PublicPost>("/insights");
export const liveJobs = () => publicData<PublicJob[]>("/jobs?pageSize=50");
export const liveStories = () => publicListAll<PublicStory>("/stories");
export const livePage = <T>(key: string) => publicData<T>(`/pages/${key}`);
