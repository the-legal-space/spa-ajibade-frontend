"use client";

import { useState } from "react";
import { FileText } from "lucide-react";
import {
  APPLICATION_STATUSES,
  getCvLink,
  listApplications,
  moveApplication,
  type Application,
  type ApplicationStatus,
} from "@/lib/admin/jobs";
import { Pager } from "@/components/admin/pager";
import {
  Button,
  Chips,
  Dialog,
  EmptyRow,
  InfoCard,
  LoadState,
  StatusPill,
  Table,
  errorText,
  fmtReceived,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const labelOf = (status: ApplicationStatus) =>
  APPLICATION_STATUSES.find(([key]) => key === status)?.[1] ?? status;

/** Everyone who applied for a role on the site, newest first. */
export function ApplicationsView() {
  const [status, setStatus] = useState<ApplicationStatus | "all">("new");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Application | null>(null);
  const [toast, showToast] = useToast();
  const { data, error, loading, reload } = useAsync(
    () => listApplications(status, page),
    [status, page],
  );

  async function move(application: Application, next: ApplicationStatus) {
    try {
      await moveApplication(application.id, next);
      showToast(`${application.fullName} moved to ${labelOf(next)}.`);
      setOpen({ ...application, status: next });
      reload();
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <Chips
        options={[
          ...APPLICATION_STATUSES.map(([value, label]) => ({ value, label })),
          { value: "all" as const, label: "All" },
        ]}
        value={status}
        onChange={(next) => {
          setStatus(next);
          setPage(1);
        }}
      />
      <LoadState
        loading={loading && !data}
        error={error}
        onRetry={reload}
        label="applications"
      />
      {data && (
        <div className="mt-4">
          <Table head={["Name", "Role", "Received", "Status"]}>
            {data.applications.map((application) => (
              <tr
                key={application.id}
                className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]"
              >
                <td className="px-4 py-4 pl-5 font-medium">
                  <button
                    type="button"
                    onClick={() => setOpen(application)}
                    className="text-left hover:underline"
                  >
                    {application.fullName}
                  </button>
                </td>
                <td className="px-4">
                  {application.job?.title ?? "A role that's gone"}
                </td>
                <td className="whitespace-nowrap px-4 text-stone">
                  {fmtReceived(application.createdAt)}
                </td>
                <td className="px-4">
                  <StatusPill
                    tone={application.status === "new" ? "new" : "outline"}
                  >
                    {labelOf(application.status)}
                  </StatusPill>
                </td>
                <td />
              </tr>
            ))}
            {!data.applications.length && (
              <EmptyRow colSpan={4}>
                {status === "new" ? "No new applications." : "Nobody here yet."}
              </EmptyRow>
            )}
          </Table>
          <Pager page={page} pages={data.pages} onChange={setPage} />
        </div>
      )}
      {open && (
        <ApplicationDialog
          application={open}
          onClose={() => setOpen(null)}
          onMove={(next) => move(open, next)}
        />
      )}
      {toast}
    </div>
  );
}

function ApplicationDialog({
  application,
  onClose,
  onMove,
}: {
  application: Application;
  onClose: () => void;
  onMove: (status: ApplicationStatus) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { scanStatus } = application.cv;

  async function openCv() {
    // The tab is opened first: a browser blocks one that opens after waiting for the link.
    const tab = window.open("", "_blank");
    setBusy(true);
    setError(null);
    try {
      const url = await getCvLink(application.id);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (err) {
      tab?.close();
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={application.fullName} onClose={onClose} wide>
      <InfoCard
        title={application.job?.title ?? "A role that's gone"}
        rows={[
          [
            "Email",
            <a
              key="email"
              href={`mailto:${application.email}`}
              className="underline hover:opacity-70"
            >
              {application.email}
            </a>,
          ],
          ["Phone", application.phone ?? "—"],
          ["Received", fmtReceived(application.createdAt)],
          ["Reference", application.reference],
        ]}
      />
      {application.coverNote && (
        <p className="mt-4 whitespace-pre-line rounded-xl bg-black/[0.03] px-4 py-3 text-[15px]">
          {application.coverNote}
        </p>
      )}
      <div className="mt-4 flex items-center gap-3">
        <Button disabled={busy || scanStatus !== "clean"} onClick={openCv}>
          <FileText className="size-4" aria-hidden /> Open the CV
        </Button>
        <span className="text-xs text-stone">
          {scanStatus === "clean"
            ? "Opening it is recorded with your name."
            : scanStatus === "infected"
              ? "This file failed the virus check, so it can't be opened."
              : "Still being checked for viruses. Try again in a minute."}
        </span>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <p className="mt-6 text-sm font-medium">Move to</p>
      <div className="mt-2">
        <Chips
          options={APPLICATION_STATUSES.map(([value, label]) => ({
            value,
            label,
          }))}
          value={application.status}
          onChange={(next) => next !== application.status && onMove(next)}
        />
      </div>
    </Dialog>
  );
}
