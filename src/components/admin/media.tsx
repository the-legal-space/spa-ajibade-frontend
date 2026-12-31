"use client";

import { useRef, useState } from "react";
import { ChevronRight, ExternalLink, FolderPlus, Plus, Trash2, Unlink, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  addMedia,
  addMediaFolder,
  fileTitle,
  fixBrokenLink,
  getMediaUses,
  listBrokenLinks,
  listMedia,
  listMediaFolders,
  listUnusedMediaIds,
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

function UploadNamesDialog({
  items,
  folder,
  busy,
  onChange,
  onClose,
  onConfirm,
}: {
  items: { file: File; name: string }[];
  folder: string | null;
  busy: boolean;
  onChange: (items: { file: File; name: string }[]) => void;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog
      title={`Upload ${items.length} ${items.length === 1 ? "file" : "files"}`}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={busy || items.some((i) => !i.name.trim())} onClick={onConfirm}>
            Upload
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">
        Set a clear name for each file. This is used as its alt/title{folder ? ` in “${folder}”` : ""}.
      </p>
      <ul className="mt-4 space-y-3">
        {items.map((item, index) => (
          <li key={`${item.file.name}-${index}`} className="rounded-xl border border-[#e4e7ec] p-3">
            <p className="truncate text-xs text-stone" title={item.file.name}>File: {item.file.name}</p>
            <label className="mt-2 block">
              <span className="mb-1 block text-sm font-medium">Name / alt text</span>
              <input
                value={item.name}
                onChange={(e) => onChange(items.map((it, i) => (i === index ? { ...it, name: e.target.value } : it)))}
                className={inputClass}
                placeholder="Describe this file"
              />
            </label>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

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
  // Asked for separately, so the library doesn't wait for it.
  const unusedIds = useAsync(listUnusedMediaIds, []);
  const broken = useAsync(listBrokenLinks, []);
  const [tab, setTab] = useState<Tab>("library");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [folder, setFolder] = useState("all");
  const [open, setOpen] = useState<MediaItem | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [addingFolder, setAddingFolder] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [pending, setPending] = useState<{ file: File; name: string }[] | null>(null);
  const [failed, setFailed] = useState<{ name: string; message: string }[]>([]);
  const [toast, showToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const files = data ?? [];
  const unused = files.filter((f) => unusedIds.data?.includes(f.id));
  const inTab = tab === "unused" ? unused : files;

  const needle = q.trim().toLowerCase();
  const shown = inTab
    .filter((f) => folder === "all" || f.folder === folder)
    .filter((f) => matches(f, filter))
    .filter((f) => !needle || [f.name, f.alt, ...(f.tags ?? [])].some((text) => text.toLowerCase().includes(needle)));

  let emptyText = "No files match.";
  if (tab === "unused") {
    if (unusedIds.loading) emptyText = "Checking which files are unused...";
    else if (unusedIds.error) emptyText = "Couldn't check which files are unused. Refresh the page to try again.";
    else if (!unused.length) emptyText = "Every file here is in use.";
  }

  function choose(list: FileList | null) {
    if (!list?.length) return;
    setPending(Array.from(list).map((file) => ({ file, name: fileTitle(file.name) })));
    if (fileInput.current) fileInput.current.value = "";
  }

  // One bad file doesn't stop the rest: what failed is listed with the reason.
  async function upload() {
    if (!pending?.length) return;
    const chosen = pending;
    setPending(null);
    const added: MediaItem[] = [];
    const problems: typeof failed = [];
    for (const [i, item] of chosen.entries()) {
      setUploading(`Uploading ${i + 1} of ${chosen.length}...`);
      try {
        added.unshift(await addMedia(item.file, folder === "all" ? null : folder, item.name));
      } catch (err) {
        problems.push({ name: item.file.name, message: errorText(err) });
      }
    }
    setUploading(null);
    setFailed(problems);
    if (!added.length) return;
    setData([...added, ...files]);
    // A new file isn't used anywhere yet.
    if (unusedIds.data) unusedIds.setData([...added.map((f) => f.id), ...unusedIds.data]);
    void folders.reload();
    showToast(`Added ${added.length} ${added.length === 1 ? "file" : "files"}${folder === "all" ? "" : ` to ${folder}`}.`);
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
      <input ref={fileInput} type="file" multiple accept="image/*,application/pdf,video/mp4" className="hidden" onChange={(e) => choose(e.target.files)} />
      {pending && (
        <UploadNamesDialog
          items={pending}
          folder={folder === "all" ? null : folder}
          busy={!!uploading}
          onChange={setPending}
          onClose={() => setPending(null)}
          onConfirm={upload}
        />
      )}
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
            { value: "unused", label: `Unused${data && unusedIds.data ? ` (${unused.length})` : ""}` },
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
                <button type="button" onClick={() => setAddingFolder(true)} className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-stone hover:bg-[#f5f7fa] hover:text-ink">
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
                            className="absolute left-2 top-2 size-5 accent-cobalt"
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
                  <p className="rounded-xl border border-dashed border-[#d0d5dd] p-8 text-center text-sm text-stone">
                    {emptyText}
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
    <button type="button" onClick={onClick} aria-pressed={active} className={cn("flex w-full justify-between rounded-lg px-2.5 py-1.5 text-left", active ? "bg-[#eaecf0] font-medium" : "text-ink-700 hover:bg-[#f5f7fa]")}>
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
  // The library list doesn't say where each file is used, so the panel asks for this one.
  const uses = useAsync(() => getMediaUses(item), [item]);
  const usedBy = uses.data ?? [];
  const pages = `${usedBy.length} ${usedBy.length === 1 ? "place" : "places"}`;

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
        {uses.loading ? (
          <p className="mt-1.5 text-sm text-stone">Checking…</p>
        ) : uses.error ? (
          <p className="mt-1.5 text-sm text-danger">Couldn&apos;t check where it&apos;s used. {errorText(uses.error)}</p>
        ) : usedBy.length ? (
          <ul className="mt-1.5 space-y-1 text-sm text-stone">
            {usedBy.map((use, i) => (
              <li key={i}>{use}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm text-stone">Not used anywhere yet.</p>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-[#e4e7ec] pt-4">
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
            if (file) void run(() => replaceMedia(item, file), usedBy.length ? `Replaced in ${pages}. The old file is in Trash.` : "Replaced. The old file is in Trash.");
          }}
        />
        {uses.loading || uses.error ? null : usedBy.length ? (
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

/** A link's file name, readable: "How-do-I-Register-a-Trademark.pdf" → "How do I Register a Trademark". */
function linkName(url: string) {
  const last = decodeURIComponent((url.split("?")[0] ?? url).split("/").filter(Boolean).pop() ?? url);
  const name = last.replace(/\.[a-z0-9]{2,4}$/i, "").replace(/[-_.]+/g, " ").trim();
  return name || url;
}

const PAGE_SIZE = 25;

/** Links on the site that go nowhere. Fixing one fixes it on every page that has it. */
function BrokenLinks({ report, showToast }: { report: Report; showToast: (message: string) => void }) {
  const [fixing, setFixing] = useState<{ link: BrokenLink; how: "choose" | "page" | "file" } | null>(null);
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE_SIZE);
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

  const needle = q.trim().toLowerCase();
  const links = (data?.links ?? []).filter((l) => !needle || [l.url, l.reason, linkName(l.url), ...l.places].some((v) => v.toLowerCase().includes(needle)));

  return (
    <div className="mt-5">
      <LoadState loading={loading} error={error} onRetry={reload} label="broken links" />
      {data && (
        <>
          <div className="rounded-2xl border border-cobalt-100 bg-[#f3f7ff] px-4 py-4 text-[15px] leading-6">
            <p className="font-semibold">What this is</p>
            <p className="mt-1 text-[#344054]">
              The overnight check finds links that need attention, including files on the old website and links to pages that no longer exist and have no redirect.
            </p>
            <p className="mt-2 text-sm text-stone">
              {data.checkedAt ? `The website is checked every night. Last checked ${fmtReceived(data.checkedAt)}.` : "The first check runs tonight."}
            </p>
          </div>

          {data.links.length > 6 && (
            <div className="mt-4">
              <SearchBox value={q} onChange={(v) => { setQ(v); setShown(PAGE_SIZE); }} placeholder="Search by file or insight" />
            </div>
          )}

          <div className="mt-4 overflow-hidden rounded-2xl border border-[#eceef2] bg-white">
            {links.slice(0, shown).map((link) => (
              <div key={link.url} className="flex items-center gap-4 border-b border-[#f0f2f5] px-4 py-4 last:border-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-danger/10 text-danger">
                  <Unlink className="size-[18px]" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium" title={link.url}>
                    {linkName(link.url)}
                  </span>
                  <span className="mt-0.5 block truncate text-sm font-medium text-stone">
                    {link.reason}
                  </span>
                  <span className="block truncate text-sm text-stone" title={link.places.join("\n")}>
                    In {link.places[0]?.replace(/^Insights: /, "")}
                    {link.places.length > 1 && ` and ${link.places.length - 1} more`}
                  </span>
                </span>
                <Button className="h-9 shrink-0 text-sm" onClick={() => setFixing({ link, how: "choose" })}>
                  Fix
                </Button>
              </div>
            ))}
            {!links.length && (
              <p className="px-4 py-6 text-sm text-stone">{data.links.length ? "No broken links match." : "No broken links. Nothing to do here."}</p>
            )}
          </div>
          {links.length > shown && (
            <div className="mt-4 text-center">
              <Button onClick={() => setShown((n) => n + PAGE_SIZE)}>Show more ({links.length - shown} left)</Button>
            </div>
          )}
        </>
      )}
      {fixing?.how === "choose" && (
        <Dialog title={`Fix "${linkName(fixing.link.url)}"`} onClose={() => setFixing(null)} footer={<Button variant="ghost" onClick={() => setFixing(null)}>Cancel</Button>}>
          <p className="text-sm text-stone">
            The link goes to <span className="break-all">{fixing.link.url}</span>, which doesn&apos;t open. It&apos;s on {fixing.link.places.length}{" "}
            {fixing.link.places.length === 1 ? "page" : "pages"}. Whatever you pick is changed on all of them.
          </p>
          <div className="mt-4 divide-y divide-[#f0f2f5] overflow-hidden rounded-xl border border-[#e4e7ec]">
            {[
              { title: "Choose the PDF from Media", hint: "Upload it to Media first if it isn't there", run: () => setFixing({ link: fixing.link, how: "file" }) },
              { title: "Link to a page or web address", hint: "Send people somewhere else that works", run: () => setFixing({ link: fixing.link, how: "page" }) },
              { title: "Remove the link", hint: "The words stay; they just stop being a link", run: () => fix(fixing.link, { remove: true }) },
            ].map((o) => (
              <button key={o.title} type="button" onClick={o.run} className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-[#f5f7fa]">
                <span>
                  <span className="block text-[15px] font-medium">{o.title}</span>
                  <span className="block text-sm text-stone">{o.hint}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-stone" aria-hidden />
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {fixing?.how === "page" && <LinkPickDialog onClose={() => setFixing(null)} onPick={(to) => fix(fixing.link, { to })} />}
      {fixing?.how === "file" && <MediaPickDialog kind="pdf" onClose={() => setFixing(null)} onPick={(file) => fix(fixing.link, { mediaId: file.id })} />}
    </div>
  );
}
