"use client";

import { useRef, useState } from "react";
import { FileText, Film, Image as ImageIcon, Plus, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MEDIA_FOLDERS,
  addMedia,
  deleteMedia,
  listMedia,
  updateMedia,
  type MediaFolder,
  type MediaItem,
} from "@/lib/admin/data";
import {
  Button,
  Chips,
  CountChip,
  Dialog,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  Segmented,
  errorText,
  fmtBytes,
  fmtDate,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

type Kind = "all" | "image" | "pdf" | "video" | "untagged";
const KIND_LABEL = { image: "Image", pdf: "PDF", video: "Video" } as const;

/** Library › Media: every image, PDF and video the site uses, in folders. */
export function MediaView() {
  const { data, setData, error, loading, reload } = useAsync(listMedia, [], "media");
  const [tab, setTab] = useState<"library" | "unused">("library");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [folder, setFolder] = useState<MediaFolder | "all">("all");
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const files = data ?? [];
  const unused = files.filter((f) => !f.usedBy.length);

  const needle = q.trim().toLowerCase();
  const shown = (tab === "unused" ? unused : files)
    .filter((f) => folder === "all" || f.folder === folder)
    .filter((f) => (kind === "all" ? true : kind === "untagged" ? f.kind === "image" && !f.alt : f.kind === kind))
    .filter((f) => !needle || f.name.toLowerCase().includes(needle) || f.alt.toLowerCase().includes(needle));

  async function upload(list: FileList | null) {
    if (!list?.length) return;
    try {
      const added = await addMedia(
        Array.from(list).map((f) => ({ file: f, name: f.name, type: f.type, size: f.size, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : null })),
        folder === "all" ? null : folder,
      );
      setData([...added, ...files]);
      showToast(`Uploaded ${added.length} ${added.length === 1 ? "file" : "files"}${folder === "all" ? "" : ` to ${folder}`}. Add alt text to each image.`);
    } catch (err) {
      showToast(errorText(err));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div>
      <PageHeader
        title="Media"
        chip={data && <CountChip>{files.length.toLocaleString("en-GB")} files</CountChip>}
        meta="Images on Cloudinary, PDFs and videos"
        actions={
          <Button variant="primary" onClick={() => fileInput.current?.click()}>
            <Plus className="size-4" aria-hidden /> Upload
          </Button>
        }
      />
      <input ref={fileInput} type="file" multiple accept="image/*,application/pdf,video/*" className="hidden" onChange={(e) => upload(e.target.files)} />
      <div className="mt-6">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "library", label: "Library" },
            { value: "unused", label: `Unused${data ? ` (${unused.length})` : ""}` },
          ]}
        />
      </div>
      <div className="mt-5">
        <SearchBox value={q} onChange={setQ} placeholder={`Search ${files.length.toLocaleString("en-GB")} files`} />
      </div>
      <div className="mt-4">
        <Chips
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: "All" },
            { value: "image", label: "Images" },
            { value: "pdf", label: "PDFs" },
            { value: "video", label: "Videos" },
            { value: "untagged", label: "Untagged" },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="the library" />
      {data && (
        <div className="mt-5 grid gap-6 md:grid-cols-[180px_1fr]">
          <nav aria-label="Folders" className="text-sm">
            <FolderButton active={folder === "all"} onClick={() => setFolder("all")} label="All files" count={files.length} />
            {MEDIA_FOLDERS.map((f) => (
              <FolderButton key={f} active={folder === f} onClick={() => setFolder(f)} label={f} count={files.filter((x) => x.folder === f).length} />
            ))}
          </nav>
          <div>
            {shown.length ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {shown.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => setOpen(f)} className="block w-full text-left hover:opacity-90">
                      <Thumb item={f} />
                      <span className="mt-1.5 block truncate text-xs font-medium">{f.name}</span>
                      <span className="block text-[11px] text-stone">
                        {KIND_LABEL[f.kind]} · {fmtBytes(f.bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-black/15 p-8 text-center text-sm text-stone">
                {tab === "unused" ? "Every file here is in use." : "No files match."}
              </p>
            )}
          </div>
        </div>
      )}
      <p className="mt-8 text-center text-sm text-stone">Images are served from Cloudinary, resized for each screen. Deleting a file moves it to Trash for 30 days.</p>

      {open && (
        <MediaPanel
          item={open}
          onClose={() => setOpen(null)}
          onSaved={(m) => {
            setData(files.map((f) => (f.id === m.id ? m : f)));
            setOpen(null);
            showToast("Saved.");
          }}
          onDeleted={(id) => {
            setData(files.filter((f) => f.id !== id));
            setOpen(null);
            showToast("Moved to Trash. It's kept for 30 days.");
          }}
        />
      )}
      {toast}
    </div>
  );
}

function FolderButton({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("flex w-full justify-between rounded-lg px-2.5 py-1.5 text-left", active ? "bg-black/[0.06] font-medium" : "text-ink-700 hover:bg-black/[0.03]")}>
      <span>{label}</span>
      <span className="text-stone">{count}</span>
    </button>
  );
}

function Thumb({ item, large }: { item: MediaItem; large?: boolean }) {
  const box = cn("flex w-full items-center justify-center overflow-hidden rounded-lg", large ? "aspect-[4/3]" : "aspect-[4/3]");
  if (item.kind === "image" && item.url) {
    return <img src={item.url} alt={item.alt} className={cn(box, "bg-black/[0.05] object-cover")} />;
  }
  if (item.kind === "pdf") {
    return (
      <span className={cn(box, "border border-black/10 bg-white text-xs font-semibold text-danger")}>
        <FileText className="mr-1 size-4" aria-hidden /> PDF
      </span>
    );
  }
  const Icon = item.kind === "video" ? Film : ImageIcon;
  return (
    <span className={cn(box, "bg-gradient-to-br from-[#5b6b78] to-[#2f3a44] text-white/70")}>
      <Icon className="size-6" aria-hidden />
    </span>
  );
}

function MediaPanel({ item, onClose, onSaved, onDeleted }: { item: MediaItem; onClose: () => void; onSaved: (m: MediaItem) => void; onDeleted: (id: string) => void }) {
  const [alt, setAlt] = useState(item.alt);
  const [folder, setFolder] = useState<MediaFolder | "">(item.folder ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save() {
    setBusy(true);
    try {
      onSaved(await updateMedia(item.id, { alt: alt.trim(), folder: folder || null }));
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    try {
      await deleteMedia(item.id);
      onDeleted(item.id);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title={item.name}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Thumb item={item} large />
      <p className="mt-3 text-sm text-stone">
        {KIND_LABEL[item.kind]} · {fmtBytes(item.bytes)} · uploaded {fmtDate(item.uploadedAt)}
      </p>
      {item.kind === "image" && (
        <Field label="Alt text" hint="Describes the picture for screen readers and search engines.">
          <input value={alt} onChange={(e) => setAlt(e.target.value)} className={inputClass} />
        </Field>
      )}
      <Field label="Folder">
        <select value={folder} onChange={(e) => setFolder(e.target.value as MediaFolder | "")} className={inputClass}>
          <option value="">No folder</option>
          {MEDIA_FOLDERS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </Field>
      <div className="mt-4">
        <p className="text-sm font-medium">Used on</p>
        {item.usedBy.length ? (
          <ul className="mt-1.5 space-y-1 text-sm text-stone">
            {item.usedBy.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-stone">Not used anywhere yet.</p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-black/10 pt-4">
        <Button className="h-9 text-sm" onClick={() => setError("Replacing a file everywhere it's used needs the admin API.")}>
          <Upload className="size-4" aria-hidden /> Replace everywhere
        </Button>
        {confirmDelete ? (
          <Button variant="danger" className="h-9 text-sm" disabled={busy} onClick={remove}>
            {item.usedBy.length ? `Delete, and remove from ${item.usedBy.length} ${item.usedBy.length === 1 ? "page" : "pages"}` : "Yes, delete"}
          </Button>
        ) : (
          <Button className="h-9 text-sm text-danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </Button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
