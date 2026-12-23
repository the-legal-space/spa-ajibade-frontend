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
} from "@/lib/admin/content-live";
import { DEMO } from "@/lib/admin/demo";
import {
  archiveCustomPage,
  deleteCustomPage,
  isCustomId,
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
  inputClass,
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
          className="absolute right-0 top-12 z-30 w-56 rounded-2xl border border-[#eceef2] bg-white p-1 shadow-lg"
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
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#eaecf0] ${name === "delete" ? "text-danger" : ""}`}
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
      <div className="mt-4 rounded-xl border border-[#e4e7ec]">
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
        <div className="mt-4 rounded-xl border border-[#e4e7ec]">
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
  const [removeKeyContact, setRemoveKeyContact] = useState(true);
  const [removeFromHome, setRemoveFromHome] = useState(true);
  const [redirect, setRedirect] = useState(true);

  return (
    <StepDialog
      title={`${page.title} has left?`}
      action="Take the profile down"
      danger
      disabled={!data}
      onClose={onClose}
      onConfirm={async () => {
        await unlessDemo(() =>
          markAsLeft(page.id, {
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
            <p className="mt-2 text-sm text-stone">
              Their {data.insights} {data.insights === 1 ? "post keeps" : "posts keep"}{" "}
              their name.
            </p>
          )}
          <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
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
