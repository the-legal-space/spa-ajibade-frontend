"use client";

import { useState } from "react";
import { listVersions, restoreVersion } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";
import {
  Button,
  Dialog,
  LoadState,
  errorText,
  fmtDayTime,
  useAsync,
} from "@/components/admin/ui";

/** Everything that was published before, newest first, with Restore. */
export function VersionsDialog({
  path,
  onClose,
  onRestored,
}: {
  /** The record's admin address, such as /admin/content/stories/123. */
  path: string;
  onClose: () => void;
  onRestored: () => void;
}) {
  const { data, error, loading, reload } = useAsync(
    () => (DEMO ? Promise.resolve([]) : listVersions(path)),
    [path],
  );
  const [asking, setAsking] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function restore(number: number) {
    setBusy(true);
    setProblem(null);
    try {
      await restoreVersion(path, number);
      onRestored();
    } catch (err) {
      setProblem(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog title="Version history" onClose={onClose} wide>
      {error ? (
        <div className="mt-6 rounded-2xl border border-[#eceef2] bg-white p-5 text-sm" role="alert">
          <p className="text-danger">Couldn&apos;t load version history.</p>
          <Button className="mt-2 h-9 text-sm" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      ) : (
        <>
          <LoadState loading={loading} error={null} onRetry={reload} label="version history" />
          {data && !data.length && (
            <p className="text-sm text-stone">
              {DEMO
                ? "Version history is not available in sample data."
                : "No published versions yet."}
            </p>
          )}
          {!!data?.length && (
        <ul className="divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
          {data.map((version, i) => (
            <li
              key={version.number}
              className="flex items-center gap-4 px-4 py-3 text-sm"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-medium">
                  {version.note || `Version ${version.number}`}
                </span>
                <span className="text-stone">
                  {fmtDayTime(version.publishedAt)}
                  {version.publishedBy?.name &&
                    ` · ${version.publishedBy.name}`}
                </span>
              </span>
              {i === 0 ? (
                <span className="text-stone">Latest</span>
              ) : asking === version.number ? (
                <Button
                  variant="primary"
                  className="h-9 text-sm"
                  disabled={busy}
                  onClick={() => restore(version.number)}
                >
                  Put it live now
                </Button>
              ) : (
                <Button
                  className="h-9 text-sm"
                  onClick={() => setAsking(version.number)}
                >
                  Restore
                </Button>
              )}
            </li>
          ))}
          </ul>
          )}
        </>
      )}
      {problem && <p className="mt-3 text-sm text-danger">{problem}</p>}
    </Dialog>
  );
}
