"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { can } from "@/lib/admin/api";
import {
  archiveArea,
  deleteContent,
  duplicateArea,
  getLeaver,
  markAsLeft,
  type LeaveChoice,
} from "@/lib/admin/content-live";
import { listPeople } from "@/lib/admin/directory";
import { DEMO } from "@/lib/admin/demo";
import {
  approvalOf,
  archiveCustomPage,
  askApproval,
  deleteCustomPage,
  isCustomId,
  listApprovers,
  sendBackApproval,
} from "@/lib/admin/more-pages-live";
import type { SitePage } from "@/lib/admin/pages";
import { useAdminAuth } from "@/components/admin/auth";
import { LinkInput } from "@/components/admin/link-picker";
import {
  Button,
  CheckRow,
  Dialog,
  Field,
  LoadState,
  ToggleRow,
  errorText,
  fmtDayTime,
  inputClass,
  textareaClass,
  useAsync,
} from "@/components/admin/ui";

type Step = "duplicate" | "archive" | "leave" | "delete";
type DialogProps = {
  page: SitePage;
  onClose: () => void;
  onDone: (message: string) => void;
};

const LABELS: Record<Step, string> = {
  duplicate: "Make a copy…",
  archive: "Take it off the site…",
  leave: "They've left the firm…",
  delete: "Delete…",
};

/** What can be done to this page besides editing it. */
function stepsFor(page: SitePage, canPublish: boolean): Step[] {
  const live = page.status !== "draft";
  if (page.kind === "practice-area") {
    const archive: Step[] = live && canPublish ? ["archive"] : [];
    return ["duplicate", ...archive, "delete"];
  }
  if (page.kind === "person") {
    return live && canPublish ? ["leave", "delete"] : ["delete"];
  }
  if (isCustomId(page.id)) {
    return live && canPublish ? ["archive", "delete"] : ["delete"];
  }
  return [];
}

/** The "…" button beside Publish. */
export function PageActions({
  page,
  onDone,
}: {
  page: SitePage;
  onDone: (message: string) => void;
}) {
  const { user } = useAdminAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const steps = stepsFor(page, can(user, "publish_pages"));

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!steps.length) return null;
  const props = {
    page,
    onClose: () => setStep(null),
    onDone: (message: string) => {
      setStep(null);
      onDone(message);
    },
  };
  const list =
    page.kind === "person"
      ? "/admin/people/"
      : page.kind === "practice-area"
        ? "/admin/practice-areas/"
        : "/admin/pages/";

  return (
    <div ref={box} className="relative">
      <Button
        aria-label="More"
        title="More"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-30 w-56 rounded-xl border border-black/10 bg-white p-1 shadow-lg"
        >
          {steps.map((name) => (
            <button
              key={name}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setStep(name);
              }}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-black/[0.05] ${name === "delete" ? "text-danger" : ""}`}
            >
              {LABELS[name]}
            </button>
          ))}
        </div>
      )}
      {step === "duplicate" && (
        <DuplicateDialog
          {...props}
          onCopied={(id) => router.push(`/admin/practice-areas/edit/?id=${id}`)}
        />
      )}
      {step === "archive" && <ArchiveDialog {...props} />}
      {step === "leave" && <LeaveDialog {...props} />}
      {step === "delete" && (
        <DeleteDialog {...props} onDeleted={() => router.push(list)} />
      )}
    </div>
  );
}

/** A dialog with one step to confirm: keeps the button busy and shows what went wrong. */
function StepDialog({
  title,
  action,
  danger,
  disabled,
  onClose,
  onConfirm,
  children,
}: {
  title: string;
  action: string;
  danger?: boolean;
  disabled?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  children: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            disabled={busy || disabled}
            onClick={confirm}
          >
            {action}
          </Button>
        </>
      }
    >
      {children}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

// The sample data has nowhere to send these, so they only say what would happen.
const unlessDemo = (step: () => Promise<unknown>) =>
  DEMO ? Promise.resolve() : step();

function DuplicateDialog({
  page,
  onClose,
  onDone,
  onCopied,
}: DialogProps & { onCopied: (id: string) => void }) {
  const [title, setTitle] = useState(`${page.title} (copy)`);
  const [copyContent, setCopyContent] = useState(true);
  return (
    <StepDialog
      title={`Copy ${page.title}`}
      action="Make the copy"
      disabled={!title.trim()}
      onClose={onClose}
      onConfirm={async () => {
        if (DEMO) return onDone("Copied, as a draft.");
        const copy = await duplicateArea(page.id, title.trim(), copyContent);
        onCopied(copy.id);
      }}
    >
      <Field label="Name of the new area">
        <input
          autoFocus
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </Field>
      <div className="mt-4 rounded-xl border border-black/10">
        <ToggleRow
          label="Copy the texts and pictures too"
          hint="Key contacts and pinned posts are never copied."
          checked={copyContent}
          onChange={setCopyContent}
        />
      </div>
      <p className="mt-3 text-xs text-stone">
        It starts as a draft. {page.title} doesn&apos;t change.
      </p>
    </StepDialog>
  );
}

function ArchiveDialog({ page, onClose, onDone }: DialogProps) {
  const isArea = page.kind === "practice-area";
  const [redirect, setRedirect] = useState(isArea);
  const [to, setTo] = useState(isArea ? "/practice-areas" : "/");
  return (
    <StepDialog
      title={`Take ${page.title} off the site?`}
      action="Take it off"
      danger
      disabled={redirect && !to}
      onClose={onClose}
      onConfirm={async () => {
        await unlessDemo(() =>
          isArea
            ? archiveArea(page.id, to)
            : archiveCustomPage(page.id, redirect ? to : null),
        );
        onDone(`${page.title} is off the site. Publish it to bring it back.`);
      }}
    >
      <p className="text-sm text-stone">
        {isArea
          ? "It also leaves the menu, Home, people's profiles and posts. Nothing is deleted."
          : "It also leaves the menu. Nothing is deleted."}
      </p>
      {!isArea && (
        <div className="mt-4 rounded-xl border border-black/10">
          <CheckRow
            label="Send visitors to another page"
            checked={redirect}
            onChange={setRedirect}
          />
        </div>
      )}
      {redirect && (
        <div className="mt-4">
          <span className="block text-sm font-medium">
            People with the old link go to
          </span>
          <div className="mt-1.5">
            <LinkInput
              label="Where the old link goes"
              value={to}
              onChange={setTo}
            />
          </div>
        </div>
      )}
    </StepDialog>
  );
}

function DeleteDialog({
  page,
  onClose,
  onDeleted,
}: DialogProps & { onDeleted: () => void }) {
  return (
    <StepDialog
      title={`Delete ${page.title}?`}
      action="Delete"
      danger
      onClose={onClose}
      onConfirm={async () => {
        await unlessDemo(() =>
          isCustomId(page.id)
            ? deleteCustomPage(page.id)
            : deleteContent(page.id),
        );
        onDeleted();
      }}
    >
      <p className="text-sm text-stone">
        {page.status === "draft"
          ? "It isn't on the site. "
          : "It comes off the site straight away. "}
        It stays in Trash for 30 days, so you can bring it back.
      </p>
    </StepDialog>
  );
}

const DEMO_LEAVER = {
  insights: 4,
  keyContactFor: [{ id: "a", title: "Tax" }],
  onHome: true,
  leftAt: null,
};

/** Someone left: takes their profile down and asks what happens to what carries their name. */
function LeaveDialog({ page, onClose, onDone }: DialogProps) {
  const { data, error, loading, reload } = useAsync(
    () => (DEMO ? Promise.resolve(DEMO_LEAVER) : getLeaver(page.id)),
    [page.id],
  );
  const people = useAsync(listPeople, [], "people-options").data ?? [];
  const [posts, setPosts] = useState<LeaveChoice["posts"]>("keep_name");
  const [reassignTo, setReassignTo] = useState("");
  const [removeKeyContact, setRemoveKeyContact] = useState(true);
  const [removeFromHome, setRemoveFromHome] = useState(true);
  const [redirect, setRedirect] = useState(true);

  const choices: [LeaveChoice["posts"], string][] = [
    ["keep_name", `Keep ${page.title}'s name`],
    ["reassign", "Move them to someone else"],
    ["firm", "Credit the firm"],
  ];
  return (
    <StepDialog
      title={`${page.title} has left?`}
      action="Take the profile down"
      danger
      disabled={!data || (posts === "reassign" && !reassignTo)}
      onClose={onClose}
      onConfirm={async () => {
        await unlessDemo(() =>
          markAsLeft(page.id, {
            posts,
            ...(posts === "reassign" ? { reassignTo } : {}),
            removeKeyContact,
            removeFromHome,
            redirect,
          }),
        );
        onDone(`${page.title}'s profile is off the site.`);
      }}
    >
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="what this touches"
      />
      {data && (
        <>
          <p className="text-sm text-stone">
            The profile comes down at once. Nothing is deleted, and publishing
            it again brings them back.
          </p>
          {data.insights > 0 && (
            <fieldset className="mt-4">
              <legend className="text-sm font-medium">
                Their {data.insights} {data.insights === 1 ? "post" : "posts"}
              </legend>
              <div className="mt-2 divide-y divide-black/[0.06] rounded-xl border border-black/10">
                {choices.map(([value, label]) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-[15px] hover:bg-black/[0.02]"
                  >
                    <input
                      type="radio"
                      name="posts"
                      checked={posts === value}
                      onChange={() => setPosts(value)}
                      className="size-4 accent-[#526d80]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {posts === "reassign" && (
            <Field label="New author">
              <select
                value={reassignTo}
                onChange={(e) => setReassignTo(e.target.value)}
                className={inputClass}
              >
                <option value="">Choose someone</option>
                {people
                  .filter((person) => !page.id.endsWith(person.id))
                  .map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-black/10">
            {data.keyContactFor.length > 0 && (
              <ToggleRow
                label="Stop showing them as a key contact"
                hint={data.keyContactFor.map((area) => area.title).join(", ")}
                checked={removeKeyContact}
                onChange={setRemoveKeyContact}
              />
            )}
            {data.onHome && (
              <ToggleRow
                label="Take them off Home"
                checked={removeFromHome}
                onChange={setRemoveFromHome}
              />
            )}
            <ToggleRow
              label="Send their old link to Our People"
              checked={redirect}
              onChange={setRedirect}
            />
          </div>
        </>
      )}
    </StepDialog>
  );
}

// --- Legal pages: asking for approval ----------------------------------------------------------------------

/** For someone who can edit a legal page but not publish it. */
export function AskApprovalDialog({ page, onClose, onDone }: DialogProps) {
  const { data, error, loading, reload } = useAsync(
    () => listApprovers(page.id),
    [page.id],
  );
  const [chosen, setChosen] = useState("");
  const [note, setNote] = useState("");
  const approvers = data ?? [];
  // With only one there's nothing to choose.
  const id = chosen || (approvers.length === 1 ? approvers[0]!.id : "");
  const name = approvers.find((a) => a.id === id)?.name;
  return (
    <StepDialog
      title="Send it for approval?"
      action="Send"
      disabled={!id}
      onClose={onClose}
      onConfirm={async () => {
        await askApproval(page.id, id, note);
        onDone(`Sent to ${name}. It goes live when they publish it.`);
      }}
    >
      <LoadState
        loading={loading}
        error={error}
        onRetry={reload}
        label="approvers"
      />
      <Field label="Who approves it">
        <select
          value={id}
          onChange={(e) => setChosen(e.target.value)}
          className={inputClass}
        >
          <option value="">Choose someone</option>
          {approvers.map((approver) => (
            <option key={approver.id} value={approver.id}>
              {approver.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note (optional)" hint="For example, what changed and why.">
        <textarea
          rows={3}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={textareaClass}
        />
      </Field>
    </StepDialog>
  );
}

/** Says a legal page is waiting for approval, and lets an approver turn it down. */
export function ApprovalNote({
  page,
  canPublish,
  onDone,
}: {
  page: SitePage;
  canPublish: boolean;
  onDone: (message: string) => void;
}) {
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const approval = approvalOf(page);
  if (!approval) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="min-w-0 flex-1">
        <b>Waiting for {approval.approverName} to approve.</b> Sent by{" "}
        {approval.requestedByName}, {fmtDayTime(approval.requestedAt)}.
        {approval.note && ` “${approval.note}”`}
        {canPublish && " Publishing it is the approval."}
      </p>
      {canPublish && (
        <Button className="h-9 text-sm" onClick={() => setSendingBack(true)}>
          Send back
        </Button>
      )}
      {sendingBack && (
        <StepDialog
          title={`Send it back to ${approval.requestedByName}?`}
          action="Send back"
          onClose={() => setSendingBack(false)}
          onConfirm={async () => {
            await sendBackApproval(page.id, note);
            setSendingBack(false);
            onDone(`Sent back to ${approval.requestedByName}.`);
          }}
        >
          <Field
            label="What should change (optional)"
            hint="Their changes stay as a draft."
          >
            <textarea
              autoFocus
              rows={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={textareaClass}
            />
          </Field>
        </StepDialog>
      )}
    </div>
  );
}
