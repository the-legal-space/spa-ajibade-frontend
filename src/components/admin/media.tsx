"use client";

import { useRef, useState } from "react";
import { ExternalLink, FolderPlus, Plus, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  addMedia,
  addMediaFolder,
  fixBrokenLink,
  listBrokenLinks,
  listMedia,
  listMediaFolders,
  replaceMedia,
  trashMedia,
  updateMedia,
  type BrokenLink,
  type LinkFix,
  type MediaFolder,
  type MediaItem,
} from "@/lib/admin/data";
import { LinkPickDialog } from "@/components/admin/link-picker";
import { MediaPickDialog, Thumb } from "@/components/admin/media-picker";
import {
  Button,
  Card,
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
  fmtReceived,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

type Tab = "library" | "unused" | "broken";
type Filter = "all" | "image" | "pdf" | "video" | "noAlt" | "untagged";
const KIND_LABEL = { image: "Image", pdf: "PDF", video: "Video" } as const;

function matches(file: MediaItem, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "noAlt") return file.kind !== "pdf" && !file.alt;
  if (filter === "untagged") return !file.tags?.length;
  return file.kind === filter;
}

/** Library › Media: every image, PDF and video the site uses, in folders. */
export function MediaView() {
  const { data, setData, error, loading, reload } = useAsync(listMedia, [], "media");
  const folders = useAsync(listMediaFolders, []);
  const broken = useAsync(listBrokenLinks, []);
  const [tab, setTab] = useState<Tab>("library");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [folder, setFolder] = useState("all");
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [addingFolder, setAddingFolder] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ name: string; message: string }[]>([]);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const files = data ?? [];
  const unused = files.filter((f) => !f.usedBy.length);
  const inTab = tab === "unused" ? unused : files;

  const needle = q.trim().toLowerCase();
  const shown = inTab
    .filter((f) => folder === "all" || f.folder === folder)
    .filter((f) => matches(f, filter))
    .filter((f) => !needle || [f.name, f.alt, ...(f.tags ?? [])].some((text) => text.toLowerCase().includes(needle)));

  // One bad file doesn't stop the rest: what failed is listed with the reason.
  async function upload(list: FileList | null) {
    if (!list?.length) return;
    const chosen = Array.from(list);
    const added: MediaItem[] = [];
    const problems: typeof failed = [];
    for (const [i, file] of chosen.entries()) {
      setUploading(`Uploading ${i + 1} of ${chosen.length}…`);
      try {
        added.unshift(await addMedia(file, folder === "all" ? null : folder));
      } catch (err) {
        problems.push({ name: file.name, message: errorText(err) });
      }
    }
    setUploading(null);
    setFailed(problems);
    if (fileInput.current) fileInput.current.value = "";
    if (!added.length) return;
    setData([...added, ...files]);
    void folders.reload();
    showToast(`Added ${added.length} ${added.length === 1 ? "file" : "files"}${folder === "all" ? "" : ` to ${folder}`}. Check the alt text on each picture.`);
  }

  async function trash(ids: string[]) {
    try {
      const { trashed, skipped } = await trashMedia(ids);
      setData(files.filter((f) => !trashed.includes(f.id)));
      setPicked([]);
      setOpen(null);
      void folders.reload();
      const moved = `Moved ${trashed.length} ${trashed.length === 1 ? "file" : "files"} to Trash, kept for 30 days.`;
      showToast(skipped.length ? `${moved} ${skipped.length} stayed: still in use.` : moved);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Media"
        chip={data && <CountChip>{files.length.toLocaleString("en-GB")} files</CountChip>}
        meta="Pictures, PDFs and videos"
        actions={
          <Button variant="primary" disabled={!!uploading} onClick={() => fileInput.current?.click()}>
            <Plus className="size-4" aria-hidden /> {uploading ?? "Upload"}
          </Button>
        }
      />
      <input ref={fileInput} type="file" multiple accept="image/*,application/pdf,video/mp4" className="hidden" onChange={(e) => upload(e.target.files)} />
      {failed.length > 0 && (
        <div className="mt-5 rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm" role="alert">
          <div className="flex justify-between gap-4">
            <p className="font-medium">
              {failed.length} {failed.length === 1 ? "file wasn't" : "files weren't"} added
            </p>
            <button type="button" onClick={() => setFailed([])} className="text-stone hover:text-ink">
              Dismiss
            </button>
          </div>
          <ul className="mt-1.5 space-y-1 text-stone">
            {failed.map((f) => (
              <li key={f.name}>
                {f.name}: {f.message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-6">
        <Segmented
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPicked([]);
          }}
          options={[
            { value: "library", label: "Library" },
            { value: "unused", label: `Unused${data ? ` (${unused.length})` : ""}` },
            { value: "broken", label: `Broken links${broken.data ? ` (${broken.data.links.length})` : ""}` },
          ]}
        />
      </div>

      {tab === "broken" ? (
        <BrokenLinks report={broken} showToast={showToast} />
      ) : (
        <>
          <div className="mt-5">
            <SearchBox value={q} onChange={setQ} placeholder="Search by name, alt text or tag" />
          </div>
          <div className="mt-4">
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "image", label: "Images" },
                { value: "pdf", label: "PDFs" },
                { value: "video", label: "Videos" },
                { value: "noAlt", label: "No alt text" },
                { value: "untagged", label: "Untagged" },
              ]}
            />
          </div>
          <LoadState loading={loading} error={error} onRetry={reload} label="the library" />
          {data && (
            <div className="mt-5 grid gap-6 md:grid-cols-[180px_1fr]">
              <nav aria-label="Folders" className="text-sm">
                <FolderButton active={folder === "all"} onClick={() => setFolder("all")} label="All files" count={files.length} />
                {folders.data?.map((f) => (
                  <FolderButton key={f.id} active={folder === f.name} onClick={() => setFolder(f.name)} label={f.name} count={f.count} />
                ))}
                <button type="button" onClick={() => setAddingFolder(true)} className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-stone hover:bg-black/[0.03] hover:text-ink">
                  <FolderPlus className="size-4" aria-hidden /> New folder
                </button>
              </nav>
              <div>
                {tab === "unused" && shown.length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
                    <span className="text-stone">
                      {picked.length ? `${picked.length} chosen` : `Nothing on the site uses these. ${fmtBytes(shown.reduce((sum, f) => sum + f.bytes, 0))} in all.`}
                    </span>
                    <button type="button" onClick={() => setPicked(picked.length === shown.length ? [] : shown.map((f) => f.id))} className="underline hover:opacity-70">
                      {picked.length === shown.length ? "Choose none" : "Choose all"}
                    </button>
                    <Button className="ml-auto h-9 text-sm" disabled={!picked.length} onClick={() => trash(picked)}>
                      <Trash2 className="size-4" aria-hidden /> Move to Trash
                    </Button>
                  </div>
                )}
                {shown.length ? (
                  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {shown.map((f) => (
                      <li key={f.id} className="relative">
                        {tab === "unused" && (
                          <input
                            type="checkbox"
                            checked={picked.includes(f.id)}
                            onChange={(e) => setPicked(e.target.checked ? [...picked, f.id] : picked.filter((id) => id !== f.id))}
                            aria-label={`Choose ${f.name}`}
                            className="absolute left-2 top-2 size-5 accent-[#526d80]"
                          />
                        )}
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
                    {tab === "unused" && !unused.length ? "Every file here is in use." : "No files match."}
                  </p>
                )}
              </div>
            </div>
          )}
        </>
      )}
      <p className="mt-8 text-center text-sm text-stone">Pictures are resized for each screen. Deleted files stay in Trash for 30 days.</p>

      {open && (
        <MediaPanel
          item={open}
          folders={folders.data ?? []}
          onClose={() => setOpen(null)}
          onChanged={(m, done) => {
            setData(files.map((f) => (f.id === m.id ? m : f)));
            setOpen(null);
            void folders.reload();
            showToast(done);
          }}
          onTrash={() => trash([open.id])}
        />
      )}
      {addingFolder && (
        <NewFolderDialog
          onClose={() => setAddingFolder(false)}
          onAdded={async (name) => {
            setAddingFolder(false);
            await folders.reload();
            setFolder(name);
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

function NewFolderDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (name: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await addMediaFolder(name.trim());
      onAdded(name.trim());
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <Dialog title="New folder" onClose={onClose}>
      <form onSubmit={add}>
        <Field label="Name">
          <input autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} className={inputClass} placeholder="Annual luncheon 2026" />
        </Field>
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        <div className="mt-6 flex justify-end">
          <Button type="submit" variant="primary" disabled={!name.trim()}>
            Make folder
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function MediaPanel({
  item,
  folders,
  onClose,
  onChanged,
  onTrash,
}: {
  item: MediaItem;
  folders: MediaFolder[];
  onClose: () => void;
  onChanged: (m: MediaItem, done: string) => void;
  onTrash: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [alt, setAlt] = useState(item.alt);
  const [tags, setTags] = useState((item.tags ?? []).join(", "));
  const [folder, setFolder] = useState(item.folder ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const replacement = useRef<HTMLInputElement>(null);
  const pages = `${item.usedBy.length} ${item.usedBy.length === 1 ? "place" : "places"}`;

  async function run(change: () => Promise<MediaItem>, done: string) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await change(), done);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  function save() {
    const tagList = tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    const words = item.kind === "pdf" ? { name: name.trim() } : { alt: alt.trim() };
    return run(() => updateMedia(item, { ...words, tags: tagList, folder: folder || null }), "Saved.");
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
          <Button variant="primary" disabled={busy || (item.kind === "pdf" ? !name.trim() : !alt.trim())} onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <Thumb item={item} />
      <p className="mt-3 flex justify-between gap-4 text-sm text-stone">
        <span>
          {KIND_LABEL[item.kind]} · {fmtBytes(item.bytes)} · uploaded {fmtDate(item.uploadedAt)}
        </span>
        {item.file && (
          <a href={item.file} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline hover:opacity-70">
            Open <ExternalLink className="size-3.5" aria-hidden />
          </a>
        )}
      </p>
      {item.kind === "pdf" ? (
        <Field label="Title" hint="Visitors see this on the download.">
          <input value={name} maxLength={200} onChange={(e) => setName(e.target.value)} className={inputClass} />
        </Field>
      ) : (
        <Field label="Alt text" hint="Describes it for screen readers and search engines.">
          <input value={alt} maxLength={300} onChange={(e) => setAlt(e.target.value)} className={inputClass} />
        </Field>
      )}
      <Field label="Folder">
        <select value={folder} onChange={(e) => setFolder(e.target.value)} className={inputClass}>
          <option value="">No folder</option>
          {folders.map((f) => (
            <option key={f.id}>{f.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Tags" hint="Separate them with commas. They help people find it later.">
        <input value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} placeholder="luncheon, 2026, lagos" />
      </Field>
      <div className="mt-4">
        <p className="text-sm font-medium">Used on</p>
        {item.usedBy.length ? (
          <ul className="mt-1.5 space-y-1 text-sm text-stone">
            {item.usedBy.map((use, i) => (
              <li key={i}>{use}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-stone">Not used anywhere yet.</p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-black/10 pt-4">
        <Button className="h-9 text-sm" disabled={busy} onClick={() => replacement.current?.click()}>
          <Upload className="size-4" aria-hidden /> Replace everywhere
        </Button>
        <input
          ref={replacement}
          type="file"
          accept={{ image: "image/*", pdf: "application/pdf", video: "video/mp4" }[item.kind]}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void run(() => replaceMedia(item, file), item.usedBy.length ? `Replaced in ${pages}. The old file is in Trash.` : "Replaced. The old file is in Trash.");
          }}
        />
        {item.usedBy.length ? (
          <span className="self-center text-xs text-stone">To delete it, take it off the {pages} above first.</span>
        ) : confirmDelete ? (
          <Button variant="danger" className="h-9 text-sm" disabled={busy} onClick={onTrash}>
            Yes, move to Trash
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

type Report = ReturnType<typeof useAsync<Awaited<ReturnType<typeof listBrokenLinks>>>>;

/** Links that go nowhere. Fixing one fixes it on every page that has it. */
function BrokenLinks({ report, showToast }: { report: Report; showToast: (message: string) => void }) {
  const [fixing, setFixing] = useState<{ link: BrokenLink; how: "page" | "file" } | null>(null);
  const { data, error, loading, reload } = report;

  async function fix(link: BrokenLink, change: LinkFix) {
    setFixing(null);
    try {
      const places = await fixBrokenLink(link.url, change);
      await reload();
      showToast(`Fixed in ${places} ${places === 1 ? "place" : "places"}.`);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div className="mt-5">
      <LoadState loading={loading} error={error} onRetry={reload} label="broken links" />
      {data && (
        <Card note={data.checkedAt ? `Checked every night. Last checked ${fmtReceived(data.checkedAt)}.` : "The first check runs tonight."}>
          {data.links.map((link) => (
            <div key={link.url} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
              <span className="min-w-0 flex-1 basis-64">
                <span className="block break-all text-[15px] font-medium">{link.url}</span>
                <span className="block text-sm text-stone">
                  {link.reason} · on {link.places.join(", ")}
                </span>
              </span>
              <Button className="h-9 text-sm" onClick={() => setFixing({ link, how: "page" })}>
                Link to a page
              </Button>
              <Button className="h-9 text-sm" onClick={() => setFixing({ link, how: "file" })}>
                Link to a PDF
              </Button>
              <button type="button" onClick={() => fix(link, { remove: true })} className="text-sm text-stone hover:text-danger">
                Remove link
              </button>
            </div>
          ))}
          {!data.links.length && <p className="px-4 py-6 text-sm text-stone">No broken links. Nothing to do here.</p>}
        </Card>
      )}
      {fixing?.how === "page" && <LinkPickDialog onClose={() => setFixing(null)} onPick={(to) => fix(fixing.link, { to })} />}
      {fixing?.how === "file" && <MediaPickDialog kind="pdf" onClose={() => setFixing(null)} onPick={(file) => fix(fixing.link, { mediaId: file.id })} />}
    </div>
  );
}
