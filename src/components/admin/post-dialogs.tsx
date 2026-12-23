"use client";

import { useState } from "react";
import Link from "next/link";
import {
  findDuplicates,
  unpublishPost,
  type Post,
  type UnpublishChoice,
} from "@/lib/admin/posts";
import { fromLagosInput, toLagosInput } from "@/lib/admin/fields";
import type { SectionField } from "@/lib/admin/fields";
import { PickField } from "@/components/admin/field-input";
import {
  Button,
  Dialog,
  Field,
  Segmented,
  ToggleRow,
  errorText,
  fmtDate,
  fmtDayTime,
  inputClass,
  useAsync,
} from "@/components/admin/ui";

type Done = (post: Post | null, message: string) => void;
type Props = { post: Post; onClose: () => void; onDone: Done };

/** Runs a dialog's step, keeping its button busy and its error in view. */
function useStep(onDone: Done) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run(step: () => Promise<Post | null>, message: string) {
    setBusy(true);
    setError(null);
    try {
      onDone(await step(), message);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }
  return { busy, error, run };
}

function Footer({
  action,
  danger,
  disabled,
  onClose,
  onConfirm,
}: {
  action: string;
  danger?: boolean;
  disabled?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <Button variant="ghost" onClick={onClose}>
        Cancel
      </Button>
      <Button
        variant={danger ? "danger" : "primary"}
        disabled={disabled}
        onClick={onConfirm}
      >
        {action}
      </Button>
    </>
  );
}

const ErrorLine = ({ children }: { children: string | null }) =>
  children ? <p className="mt-3 text-sm text-danger">{children}</p> : null;

/** Warns when a live post already has much the same title. It never blocks. */
function DuplicateWarning({ postId }: { postId: string }) {
  const { data } = useAsync(() => findDuplicates(postId), [postId]);
  if (!data?.length) return null;
  return (
    <div className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="font-medium">This may repeat something we published:</p>
      <ul className="mt-1 space-y-1">
        {data.slice(0, 3).map(({ post, publishedAt }) => (
          <li key={post.id}>
            <Link
              href={`/admin/insights/post/?id=${post.id}`}
              target="_blank"
              className="underline hover:opacity-70"
            >
              {post.title}
            </Link>{" "}
            ({publishedAt ? fmtDate(publishedAt) : "no date"}, similar title)
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Publish now or at a time. */
export function GoLiveDialog({
  post,
  issues,
  onPublish,
  onClose,
  onDone,
}: Props & {
  issues: string[];
  onPublish: (at?: string) => Promise<Post | null>;
}) {
  const [when, setWhen] = useState<"now" | "later">("now");
  const [at, setAt] = useState(() => {
    const tomorrow = toLagosInput(
      new Date(Date.now() + 86_400_000).toISOString(),
    );
    return `${tomorrow.slice(0, 10)}T09:00`;
  });
  const { busy, error, run } = useStep(onDone);
  const time = when === "later" ? fromLagosInput(at) : undefined;
  const past = !!time && new Date(time).getTime() < Date.now();

  return (
    <Dialog
      title="Publish this post?"
      onClose={onClose}
      wide
      footer={
        <Footer
          action={when === "later" ? "Schedule" : "Publish now"}
          disabled={busy || past || (when === "later" && !time)}
          onClose={onClose}
          onConfirm={() =>
            run(
              () => onPublish(time),
              time ? `Goes live ${fmtDayTime(time)}.` : "It's live.",
            )
          }
        />
      }
    >
      <DuplicateWarning postId={post.id} />
      <p className="text-[15px] font-medium">{post.title}</p>
      {issues.length > 0 && (
        <ul className="mt-3 list-disc rounded-xl bg-amber-50 py-3 pl-8 pr-4 text-sm text-amber-900">
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        <Segmented
          value={when}
          onChange={setWhen}
          options={[
            { value: "now", label: "Now" },
            { value: "later", label: "Later" },
          ]}
        />
      </div>
      {when === "later" && (
        <Field
          label="Goes live (Lagos time)"
          hint={past ? "Pick a time that's still to come." : undefined}
        >
          <input
            type="datetime-local"
            value={at}
            onChange={(e) => setAt(e.target.value)}
            className={inputClass}
          />
        </Field>
      )}
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  );
}

export function UnpublishDialog({ post, onClose, onDone }: Props) {
  const [redirect, setRedirect] =
    useState<UnpublishChoice["redirect"]>("listing");
  const [target, setTarget] = useState<SectionField>({
    key: "redirectTo",
    label: "The other post",
    type: "pick",
    from: "posts",
    single: true,
    value: "",
  });
  const [removeFromFeatured, setRemoveFromFeatured] = useState(true);
  const [removeFromProfile, setRemoveFromProfile] = useState(false);
  const { busy, error, run } = useStep(onDone);
  const choices: [UnpublishChoice["redirect"], string][] = [
    ["listing", "The Insights page"],
    ["post", "Another post"],
    ["none", "A “no longer available” page"],
  ];
  return (
    <Dialog
      title="Take this post off the site?"
      onClose={onClose}
      footer={
        <Footer
          danger
          action="Unpublish"
          disabled={busy || (redirect === "post" && !target.value)}
          onClose={onClose}
          onConfirm={() =>
            run(
              () =>
                unpublishPost(post.id, {
                  redirect,
                  ...(redirect === "post" ? { redirectTo: target.value } : {}),
                  removeFromFeatured,
                  removeFromProfile,
                }),
              "It's off the site, and back in Drafts.",
            )
          }
        />
      }
    >
      <p className="text-sm text-stone">
        Nothing is deleted. You can publish it again whenever you like.
      </p>
      <p className="mt-4 text-sm font-medium">People with the old link see</p>
      <div className="mt-2 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
        {choices.map(([value, label]) => (
          <label
            key={value}
            className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-[15px] hover:bg-[#f5f7fa]"
          >
            <input
              type="radio"
              name="redirect"
              checked={redirect === value}
              onChange={() => setRedirect(value)}
              className="size-4 accent-cobalt"
            />
            {label}
          </label>
        ))}
      </div>
      {redirect === "post" && (
        <PickField
          field={target}
          onChange={(change) => setTarget({ ...target, ...change })}
        />
      )}
      <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
        <ToggleRow
          label="Take it off Home and the featured carousel"
          checked={removeFromFeatured}
          onChange={setRemoveFromFeatured}
        />
        <ToggleRow
          label="Take it off the author's profile too"
          checked={removeFromProfile}
          onChange={setRemoveFromProfile}
        />
      </div>
      <ErrorLine>{error}</ErrorLine>
    </Dialog>
  );
}
