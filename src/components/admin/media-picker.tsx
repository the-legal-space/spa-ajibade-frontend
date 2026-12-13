"use client";

import { useRef, useState } from "react";
import { FileText, Film, Image as ImageIcon, Upload } from "lucide-react";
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
  if (item.url) {
    return (
      <img
        src={item.url}
        alt=""
        loading="lazy"
        className={cn(box, "bg-black/[0.05] object-cover")}
      />
    );
  }
  if (item.kind === "pdf") {
    return (
      <span
        className={cn(
          box,
          "border border-black/10 bg-white text-xs font-semibold text-danger",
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
    setUploading(true);
    setProblem(null);
    try {
      onPick(await addMedia(file, null));
    } catch (err) {
      setProblem(errorText(err));
      setUploading(false);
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

/** A card row for a picture, PDF or video: what's chosen now, with Change and Remove. */
export function MediaRow({
  label,
  hint,
  kind = "image",
  value,
  onChange,
  required,
}: {
  label: string;
  hint?: string;
  kind?: MediaItem["kind"];
  value: PickedFile | null;
  onChange: (file: PickedFile | null) => void;
  required?: boolean;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex items-center gap-4 px-4 py-3 text-[15px]">
      <span className="w-16 shrink-0">
        <Thumb item={{ kind, url: value?.url ?? null }} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block">{label}</span>
        <span className="block truncate text-xs text-stone">
          {value?.name ?? hint ?? "None chosen"}
        </span>
      </span>
      {value && !required && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="text-sm text-stone hover:text-danger"
        >
          Remove
        </button>
      )}
      <Button className="h-9 text-sm" onClick={() => setPicking(true)}>
        {value ? "Change" : "Choose"}
      </Button>
      {picking && (
        <MediaPickDialog
          kind={kind}
          onClose={() => setPicking(false)}
          onPick={(file) => {
            onChange({ id: file.id, name: file.name, url: file.url });
            setPicking(false);
          }}
        />
      )}
    </div>
  );
}
