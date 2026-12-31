// The media library against the real API (/admin/media). Files are uploaded as they are; the API checks their
// type and size. The screens know folders by name.

import { SITE_URL } from "@/lib/env";
import {
  adminFetch,
  adminJson,
  clearAdminCache,
  type Page,
} from "@/lib/admin/api";
import {
  fileTitle,
  type LinkFix,
  type MediaFolder,
  type MediaItem,
  type MediaPatch,
} from "@/lib/admin/data";

type ApiMedia = {
  id: string;
  revision: number;
  kind: "image" | "document" | "video";
  url: string;
  posterUrl: string | null;
  alt: string | null;
  title: string | null;
  bytes: number;
  folder: string | null;
  tags: string[];
  createdAt: string;
  /** Filled only by GET /admin/media/{id}; the list leaves it empty. */
  usedBy?: { label: string }[];
};

const PAGES_AT_ONCE = 4;

/** Every page of a media list. The first page says how many there are; the rest come a few at a time. */
async function listEveryPage<T>(
  query: Record<string, string>,
  fresh = false,
): Promise<T[]> {
  const getPage = (page: number) =>
    adminJson<Page<T>>("/admin/media", {
      query: { ...query, page, pageSize: 50 },
      fresh,
    });

  const first = await getPage(1);
  const all = [...first.data];
  const last = first.meta.totalPages;
  for (let start = 2; start <= last; start += PAGES_AT_ONCE) {
    const batch: Promise<Page<T>>[] = [];
    for (
      let page = start;
      page < start + PAGES_AT_ONCE && page <= last;
      page++
    ) {
      batch.push(getPage(page));
    }
    for (const result of await Promise.all(batch)) all.push(...result.data);
  }
  return all;
}

/** The files nothing uses. The library list doesn't say, so this is asked separately. */
export async function listLiveUnusedIds() {
  const files = await listEveryPage<{ id: string }>({ unused: "true" }, true);
  return files.map((file) => file.id);
}

export async function listLiveMediaFolders() {
  const { data } = await adminJson<{ data: MediaFolder[] }>(
    "/admin/media/folders",
  );
  return data.map(({ id, name, count }) => ({ id, name, count }));
}

export async function addLiveMediaFolder(name: string) {
  await adminJson("/admin/media/folders", {
    method: "POST",
    body: JSON.stringify({ name }),
  });
}

async function folderId(name: string | null) {
  if (!name) return null;
  const folders = await listLiveMediaFolders();
  return folders.find((f) => f.name === name)?.id ?? null;
}

function toItem(m: ApiMedia, folders: MediaFolder[]): MediaItem {
  return {
    id: m.id,
    revision: m.revision,
    name: m.title || m.alt || m.url.split("/").pop() || "file",
    kind: m.kind === "document" ? "pdf" : m.kind,
    folder: folders.find((f) => f.id === m.folder)?.name ?? null,
    bytes: m.bytes,
    url: m.kind === "image" ? m.url : m.posterUrl,
    file: m.url,
    alt: m.alt ?? "",
    tags: m.tags,
    usedBy: (m.usedBy ?? []).map((use) => use.label),
    uploadedAt: m.createdAt,
  };
}

const itemFrom = async (m: ApiMedia) => toItem(m, await listLiveMediaFolders());

export async function listLiveMedia() {
  const [folders, files] = await Promise.all([
    listLiveMediaFolders(),
    listEveryPage<ApiMedia>({}),
  ]);
  return files.map((file) => toItem(file, folders));
}

type BulkResult = { media: ApiMedia | null; error: { message: string } | null };

/**
 * Uploads one file. The bulk endpoint gives every picture in a batch the same alt text, so images and PDFs go
 * one at a time with their own; videos are only taken by the bulk one.
 */
export async function addLiveMedia(
  file: File,
  folder: string | null,
  name?: string,
) {
  const form = new FormData();
  const id = await folderId(folder);
  if (id) form.append("folder", id);
  const label = name?.trim() || fileTitle(file.name);

  if (file.type.startsWith("video/")) {
    form.append("files", file);
    form.append("alt", label);
    const { data } = await adminJson<{ data: BulkResult[] }>(
      "/admin/media/bulk",
      { method: "POST", body: form },
    );
    const result = data[0];
    if (!result?.media) {
      throw new Error(result?.error?.message ?? "It couldn't be added.");
    }
    return itemFrom(result.media);
  }

  const isPdf = file.type === "application/pdf";
  form.append("file", file);
  form.append("kind", isPdf ? "document" : "image");
  form.append(isPdf ? "title" : "alt", label);
  const { data } = await adminJson<{ data: ApiMedia }>("/admin/media", {
    method: "POST",
    body: form,
  });
  return itemFrom(data);
}

/** Every place one file is used. Only the file's own record lists them. */
export async function getLiveMediaUses(id: string) {
  const { data } = await adminJson<{ data: ApiMedia }>(`/admin/media/${id}`, {
    fresh: true,
  });
  return (data.usedBy ?? []).map((use) => use.label);
}

const ifMatch = (item: MediaItem) => ({ "If-Match": String(item.revision) });

export async function updateLiveMedia(item: MediaItem, patch: MediaPatch) {
  const body: Record<string, unknown> = {};
  if (patch.alt !== undefined) body.alt = patch.alt;
  if (patch.name !== undefined) body.title = patch.name;
  if (patch.tags !== undefined) body.tags = patch.tags;
  if (patch.folder !== undefined) body.folder = await folderId(patch.folder);
  const { data } = await adminJson<{ data: ApiMedia }>(
    `/admin/media/${item.id}`,
    { method: "PATCH", headers: ifMatch(item), body: JSON.stringify(body) },
  );
  return itemFrom(data);
}

export async function replaceLiveMedia(item: MediaItem, file: File) {
  const form = new FormData();
  form.append("file", file);
  form.append("keepOld", "true");
  const res = await adminFetch(`/admin/media/${item.id}/file`, {
    method: "PUT",
    headers: ifMatch(item),
    body: form,
  });
  return itemFrom(((await res.json()) as { data: ApiMedia }).data);
}

export async function trashLiveMedia(ids: string[]) {
  const { data } = await adminJson<{
    data: { trashed: string[]; skipped: { id: string; message: string }[] };
  }>("/admin/media/trash", { method: "POST", body: JSON.stringify({ ids }) });
  return data;
}

// --- Broken links ------------------------------------------------------------------------------------------

type ApiReport = {
  checkedAt: string | null;
  brokenLinks: {
    url: string;
    reason: string;
    places: { label: string }[];
  }[];
};

/** The server only reports links into the firm's old website; it doesn't check other sites. */
const REASONS: Record<string, string> = {
  old_wordpress: "Old WordPress file",
  missing_page: "Page not found",
};

export async function listLiveBrokenLinks() {
  const { data } = await adminJson<{ data: ApiReport }>("/admin/media/report", {
    fresh: true,
  });
  return {
    checkedAt: data.checkedAt,
    links: data.brokenLinks.map((link) => ({
      url: link.url,
      reason: REASONS[link.reason] ?? "Doesn't work",
      places: [...new Set(link.places.map((place) => place.label))],
    })),
  };
}

/** An old address on this site also gets a redirect, for links in old emails and on other sites. */
function isOwnSiteLink(value: string) {
  if (value.startsWith("/")) return true;
  try {
    const cleanHost = (host: string) =>
      host.replace(/^www\./i, "").toLowerCase();
    const host = cleanHost(new URL(value).hostname);
    const configuredHost = cleanHost(new URL(SITE_URL).hostname);
    return host === configuredHost || host === "spaajibade.com";
  } catch {
    return false;
  }
}

export async function fixLiveBrokenLink(url: string, fix: LinkFix) {
  const redirect = isOwnSiteLink(url) && !("remove" in fix);
  const body = { url, ...fix, ...(redirect ? { redirect } : {}) };
  const { data } = await adminJson<{ data: { places: number } }>(
    "/admin/media/report/fix-link",
    { method: "POST", body: JSON.stringify(body) },
  );
  clearAdminCache(); // the link changed on other screens too
  return data.places;
}
