"use client";

import { useRef, useState } from "react";
import { ExternalLink, FileText, Film, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { addMedia, listMedia, type MediaItem } from "@/lib/admin/data";
import {
  Button,
  Dialog,
  LoadState,
  SearchBox,
  errorText,
  useAsync,
} from "@/components/admin/ui";

const ACCEPT = {
  image: "image/*",
  pdf: "application/pdf",
  video: "video/mp4",
} as const;

export function Thumb({ item }: { item: Pick<MediaItem, "kind" | "url"> }) {
  const box =
    "flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg";
  // A PDF's address is the file itself, not a picture of it.
  if (item.url && item.kind !== "pdf") {
    return (
      <img
        src={item.url}
        alt=""
        loading="lazy"
        className={cn(box, "bg-[#f2f4f7] object-cover")}
      />
    );
  }
  if (item.kind === "pdf") {
    return (
      <span
        className={cn(
          box,
          "border border-[#e4e7ec] bg-white text-xs font-semibold text-danger",
        )}
      >
        <FileText className="mr-1 size-4" aria-hidden /> PDF
      </span>
    );
  }
  const Icon = item.kind === "video" ? Film : ImageIcon;
  return (
    <span
      className={cn(
        box,
        "bg-gradient-to-br from-[#5b6b78] to-[#2f3a44] text-white/70",
      )}
    >
      <Icon className="size-6" aria-hidden />
    </span>
  );
}

/** Choose a file from the library, or upload one here without leaving the page. */
export function MediaPickDialog({
  kind,
  onClose,
  onPick,
}: {
  kind: MediaItem["kind"];
  onClose: () => void;
  onPick: (item: MediaItem) => void;
}) {
  const { data, error, loading, reload } = useAsync(listMedia, [], "media");
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const needle = q.trim().toLowerCase();
  const files = (data ?? []).filter(
    (f) =>
      f.kind === kind &&
      (!needle || `${f.name} ${f.alt}`.toLowerCase().includes(needle)),
  );

  async function upload(file: File | undefined) {
    if (!file) return;
    const suggested = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    const entered = window.prompt("Name for this file (used as alt text):", suggested);
    if (entered === null) {
      if (input.current) input.current.value = "";
      return;
    }
    setUploading(true);
    setProblem(null);
    try {
      onPick(await addMedia(file, null, entered));
    } catch (err) {
      setProblem(errorText(err));
      setUploading(false);
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Dialog
      title={
        kind === "pdf"
          ? "Choose a PDF"
          : `Choose ${kind === "video" ? "a video" : "a picture"}`
      }
      onClose={onClose}
      wide
    >
      <div className="flex gap-2">
        <div className="flex-1">
          <SearchBox value={q} onChange={setQ} placeholder="Search Media" />
        </div>
        <Button
          className="h-12"
          disabled={uploading}
          onClick={() => input.current?.click()}
        >
          <Upload className="size-4" aria-hidden />
          {uploading ? "Uploading…" : "Upload"}
        </Button>
        <input
          ref={input}
          type="file"
          accept={ACCEPT[kind]}
          className="hidden"
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </div>
      {problem && <p className="mt-3 text-sm text-danger">{problem}</p>}
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="the library"
      />
      {data && !files.length && (
        <p className="mt-6 text-sm text-stone">
          {needle ? `Nothing matches “${q}”.` : "Nothing here yet. Upload one."}
        </p>
      )}
      <ul className="mt-4 grid max-h-[50vh] grid-cols-3 gap-3 overflow-y-auto">
        {files.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => onPick(f)}
              className="block w-full rounded-lg text-left hover:opacity-80"
            >
              <Thumb item={f} />
              <span className="mt-1 block truncate text-xs">{f.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

/** The file chosen for a field: enough to show it, and the id the API stores. */
export type PickedFile = { id: string; name: string; url: string | null };

/** Top right of a file row: a small picture, or a tag saying what kind of file it is. */
function KindMark({ kind, url }: { kind: MediaItem["kind"]; url: string | null }) {
  if (kind === "image" && url) {
    return (
      <img src={url} alt="" className="size-12 shrink-0 rounded-lg bg-[#f2f4f7] object-cover" />
    );
  }
  const Icon = kind === "pdf" ? FileText : kind === "video" ? Film : ImageIcon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold",
        kind === "pdf" ? "bg-danger/10 text-danger" : "bg-[#f2f4f7] text-[#667085]",
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {kind === "pdf" ? "PDF" : kind === "video" ? "Video" : "Picture"}
    </span>
  );
}

/** A card row for a picture, PDF or video: what's chosen now, with Change and Remove. */
export function MediaRow({
  label,
  hint,
  kind = "image",
  value,
  onChange,
  required,
  openUrl,
}: {
  label: string;
  hint?: string;
  kind?: MediaItem["kind"];
  value: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  required?: boolean;
  /** Shows a button that opens the file in a new tab. */
  openUrl?: string | null;
}) {
  const [picking, setPicking] = useState(false);
  const iconButton =
    "flex size-8 items-center justify-center rounded-lg transition-colors";
  const changeBar = (
    // The whole width of the card, as its last step.
    <button
      type="button"
      onClick={() => setPicking(true)}
      className="block w-full border-t border-[#eceef2] py-2.5 text-center text-sm font-medium text-cobalt transition-colors hover:bg-cobalt-25"
    >
      {value ? "Change" : "Choose"}
    </button>
  );
  const picker = picking && (
    <MediaPickDialog
      kind={kind}
      onClose={() => setPicking(false)}
      onPick={(file) => {
        // A PDF has no picture, so its address is the file itself.
        onChange({ id: file.id, name: file.name, url: file.kind === "pdf" ? (file.file ?? file.url) : file.url });
        setPicking(false);
      }}
    />
  );

  // A picture: the picture itself, big, with its name beside it and Remove in the corner.
  if (kind === "image") {
    return (
      <div>
        <div className="relative flex items-end gap-4 p-4">
          {value?.url ? (
            <img
              src={value.url}
              alt=""
              className="size-24 shrink-0 rounded-xl bg-[#f2f4f7] object-cover"
            />
          ) : (
            <span className="flex size-24 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#c9d0da] text-[#98a2b3]">
              <ImageIcon className="size-6" aria-hidden />
            </span>
          )}
          <span className="min-w-0 flex-1 pb-0.5 pr-8">
            <span className="block text-[13px] text-[#667085]">{label}</span>
            <span
              className={cn(
                "mt-0.5 block break-words text-[15px] leading-snug",
                value ? "font-medium text-ink" : "text-[#98a2b3]",
              )}
            >
              {value?.name ?? hint ?? "None chosen"}
            </span>
          </span>
          {value && !required && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={`Remove ${label.toLowerCase()}`}
              title="Remove"
              className={cn(iconButton, "absolute right-3 top-3 text-danger hover:bg-danger/10")}
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
        </div>
        {changeBar}
        {picker}
      </div>
    );
  }

  return (
    <div>
      <div className="px-4 pb-3 pt-3.5">
        <span className="block text-[13px] text-[#667085]">{label}</span>
        {value && openUrl ? (
          <a
            href={openUrl}
            target="_blank"
            rel="noreferrer"
            title="Open in a new tab"
            className="mt-0.5 block break-words text-[15px] font-medium leading-snug text-ink hover:text-cobalt hover:underline"
          >
            {value.name}
          </a>
        ) : (
          <span
            className={cn(
              "mt-0.5 block break-words text-[15px] leading-snug",
              value ? "font-medium text-ink" : "text-[#98a2b3]",
            )}
          >
            {value?.name ?? hint ?? "None chosen"}
          </span>
        )}
        <div className="mt-3 flex min-h-8 items-center justify-between gap-3">
          <span className="-ml-1.5 flex items-center gap-0.5">
            {value && openUrl && (
              <a
                href={openUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open ${value.name}`}
                title="Open in a new tab"
                className={cn(iconButton, "text-[#667085] hover:bg-cobalt-50 hover:text-cobalt")}
              >
                <ExternalLink className="size-4" aria-hidden />
              </a>
            )}
            {value && !required && (
              <button
                type="button"
                onClick={() => onChange(null)}
                aria-label={`Remove ${label.toLowerCase()}`}
                title="Remove"
                className={cn(iconButton, "text-danger hover:bg-danger/10")}
              >
                <Trash2 className="size-4" aria-hidden />
              </button>
            )}
          </span>
          {value && openUrl ? (
            <a href={openUrl} target="_blank" rel="noreferrer" title="Open in a new tab" className="rounded-md hover:opacity-80">
              <KindMark kind={kind} url={value.url} />
            </a>
          ) : (
            <KindMark kind={kind} url={value?.url ?? null} />
          )}
        </div>
      </div>
      {changeBar}
      {picker}
    </div>
  );
}
