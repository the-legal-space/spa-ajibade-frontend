// The media library against the real API (/admin/media). Files are uploaded as they are; the API checks their
// type. Folders are matched by name, and made when a file is moved to one that doesn't exist yet.

import { adminJson, type Page } from "@/lib/admin/api";
import type { MediaFolder, MediaItem } from "@/lib/admin/data";

type ApiMedia = {
  id: string;
  kind: "image" | "document" | "video";
  url: string;
  alt: string | null;
  title: string | null;
  bytes: number;
  folder: string | null;
  createdAt: string;
  usedBy: { label: string }[];
  mimeType: string;
};

type Folder = { id: string; name: string };

let folders: Promise<Folder[]> | null = null;

function loadFolders() {
  if (!folders) {
    folders = adminJson<{ data: Folder[] }>("/admin/media/folders").then(
      (r) => r.data,
    );
    folders.catch(() => (folders = null));
  }
  return folders;
}

async function folderId(name: MediaFolder | null) {
  if (!name) return null;
  const found = (await loadFolders()).find((f) => f.name === name);
  if (found) return found.id;
  const { data } = await adminJson<{ data: Folder }>("/admin/media/folders", {
    method: "POST",
    body: JSON.stringify({ name, parent: null }),
  });
  folders = null;
  return data.id;
}

function toItem(m: ApiMedia, list: Folder[]): MediaItem {
  const name = m.title || m.url.split("/").pop() || "file";
  return {
    id: m.id,
    name,
    kind: m.kind === "document" ? "pdf" : m.kind,
    folder:
      (list.find((f) => f.id === m.folder)?.name as MediaFolder | undefined) ??
      null,
    bytes: m.bytes,
    url: m.kind === "image" ? m.url : null,
    alt: m.alt ?? "",
    usedBy: m.usedBy.map((use) => use.label),
    uploadedAt: m.createdAt,
  };
}

export async function listLiveMedia() {
  const list = await loadFolders();
  const all: ApiMedia[] = [];
  for (let page = 1; ; page++) {
    const result = await adminJson<Page<ApiMedia>>("/admin/media", {
      query: { page, pageSize: 50 },
    });
    all.push(...result.data);
    if (page >= result.meta.totalPages) break;
  }
  return all.map((m) => toItem(m, list));
}

/** Uploads each file. Images start with their file name as alt text, to be rewritten in the library. */
export async function addLiveMedia(
  files: { file: File }[],
  folder: MediaFolder | null,
) {
  const id = await folderId(folder);
  const added: MediaItem[] = [];
  for (const { file } of files) {
    const kind =
      file.type === "application/pdf"
        ? "document"
        : file.type.startsWith("video/")
          ? "video"
          : "image";
    const plainName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const form = new FormData();
    form.append("file", file);
    form.append("kind", kind);
    form.append(kind === "document" ? "title" : "alt", plainName);
    if (id) form.append("folder", id);
    const { data } = await adminJson<{ data: ApiMedia }>("/admin/media", {
      method: "POST",
      body: form,
    });
    added.push(toItem(data, await loadFolders()));
  }
  return added;
}

export async function updateLiveMedia(
  id: string,
  patch: Partial<Pick<MediaItem, "alt" | "folder">>,
) {
  const body: Record<string, unknown> = {};
  if (patch.alt !== undefined) body.alt = patch.alt;
  if (patch.folder !== undefined) body.folder = await folderId(patch.folder);
  const { data } = await adminJson<{ data: ApiMedia }>(`/admin/media/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  return toItem(data, await loadFolders());
}

/** Moves the file to Trash. The API refuses while something still uses it, and says where. */
export async function deleteLiveMedia(id: string) {
  await adminJson(`/admin/media/${id}`, { method: "DELETE" });
  return true;
}
