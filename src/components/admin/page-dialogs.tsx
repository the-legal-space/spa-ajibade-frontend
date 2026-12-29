"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEMO } from "@/lib/admin/demo";
import {
  fieldText,
  fromLagosInput,
  splitLink,
  toLagosInput,
} from "@/lib/admin/fields";
import type {
  PageVersion,
  Section,
  SectionField,
  SitePage,
} from "@/lib/admin/pages";
import { getLiveVersionSections } from "@/lib/admin/pages-live";
import { FieldList } from "@/components/admin/field-input";
import {
  Button,
  Dialog,
  Segmented,
  errorText,
  fmtDayTime,
  inputClass,
} from "@/components/admin/ui";

/** Things worth fixing before a page goes live. They warn; they never block. */
export function accessibilityIssues(sections: Section[]) {
  const issues: string[] = [];
  const check = (place: string, fields: SectionField[]) => {
    for (const field of fields) {
      const { label, value, max } = field;
      if (max && value.length > max) {
        issues.push(
          `${place}: “${label}” is ${value.length} characters (keep it under ${max}).`,
        );
      }
      if (field.required && !fieldText(field).trim()) {
        issues.push(`${place}: “${label}” is empty.`);
      }
      if (field.type === "link" && value) {
        const link = splitLink(value);
        if (!link.href) issues.push(`${place}: “${link.label}” goes nowhere.`);
        if (/^(click here|read more)$/i.test(link.label)) {
          issues.push(`${place}: “${link.label}” doesn't say where it goes.`);
        }
      }
    }
  };
  for (const section of sections) {
    if (section.state === "hidden") continue;
    check(section.title, section.fields);
    section.slides?.forEach((slide, i) => {
      if (slide.state !== "hidden") check(`Slide ${i + 1}`, slide.fields);
    });
  }
  return issues;
}

/** Asks before leaving with unpublished changes (closing the tab, reload, or a sidebar link). */
export function useLeaveGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest("a");
      if (
        !a ||
        a.target === "_blank" ||
        !a.href ||
        a.href.startsWith("javascript")
      )
        return;
      if (
        !window.confirm("Leave without saving? Your changes here will be lost.")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
}

/** Publish now or schedule, with the accessibility check's findings above the button. */
export function PublishDialog({
  title,
  changes,
  issues,
  note,
  onClose,
  onConfirm,
  onSuccess,
  onError,
}: {
  title: string;
  changes: [string, string][];
  issues: string[];
  /** Said above the button, such as that other saved changes go live too. */
  note?: string;
  onClose: () => void;
  onConfirm: (at?: string) => Promise<void>;
  onSuccess?: () => void;
  onError?: (message: string) => void;
}) {
  const [when, setWhen] = useState<"now" | "later">("now");
  // Tomorrow at 9, Lagos time.
  const [at, setAt] = useState(() => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString();
    return `${toLagosInput(tomorrow).slice(0, 10)}T09:00`;
  });
  const past =
    when === "later" && !(new Date(fromLagosInput(at)).getTime() > Date.now());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await onConfirm(when === "later" ? fromLagosInput(at) : undefined);
      setBusy(false);
      onClose();
      onSuccess?.();
    } catch (e) {
      const message = errorText(e);
      setErr(message);
      setBusy(false);
      onError?.(message);
    }
  };
  return (
    <Dialog
      title={title}
      onClose={busy ? () => undefined : onClose}
      wide
      footer={
        <>
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || past} onClick={go}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Publishing…
              </>
            ) : when === "now" ? (
              "Publish now"
            ) : (
              "Schedule"
            )}
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">
        Visitors see it as soon as it&apos;s published. You can go back to the
        old version from Version history.
      </p>
      {changes.length > 0 && (
        <div className="mt-4 divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
          {changes.map(([k, v], i) => (
            <div key={i} className="px-4 py-2.5 text-sm">
              <span className="block font-medium">{k}</span>
              <span className="line-clamp-2 text-stone">{v}</span>
            </div>
          ))}
        </div>
      )}
      {note && <p className="mt-3 text-sm">{note}</p>}
      <div
        className={cn(
          "mt-4 rounded-xl px-4 py-3 text-sm",
          issues.length ? "bg-amber-50 text-amber-900" : "bg-[#f9fafb]",
        )}
      >
        <p className="flex items-center gap-2 font-medium">
          <ShieldCheck className="size-4" aria-hidden />
          {issues.length ? "Worth a look first" : "Checked. Nothing to fix"}
        </p>
        {issues.length > 0 && (
          <ul className="mt-1.5 list-disc pl-6 text-[13px] leading-5">
            {issues.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm font-medium">When</span>
        <Segmented
          options={[
            { value: "now", label: "Now" },
            { value: "later", label: "Schedule" },
          ]}
          value={when}
          onChange={setWhen}
        />
      </div>
      {when === "later" && (
        <input
          type="datetime-local"
          value={at}
          onChange={(e) => setAt(e.target.value)}
          className={cn(inputClass, "mt-3")}
          aria-label="Publish at, Lagos time"
        />
      )}
      {when === "later" && (
        <p className="mt-1 text-xs text-stone">
          {past ? "Pick a time that's still to come." : "Lagos time."}
        </p>
      )}
      {err && <p className="mt-3 text-sm text-danger">{err}</p>}
    </Dialog>
  );
}

/** The sample pages keep only a title, address and description. */
const demoSettings = (page: SitePage): SectionField[] => [
  { key: "title", label: "Page title", type: "text", value: page.title },
  {
    key: "path",
    label: "Address",
    type: "text",
    value: page.path,
    hint: "Changing it adds a redirect from the old address.",
  },
  {
    key: "description",
    label: "Description for search and link previews",
    type: "long",
    max: 160,
    value: page.description,
  },
];

/** Title, address, search texts and where the page shows. */
export function PageSettingsDialog({
  page,
  menu,
  onClose,
  onSave,
}: {
  page: SitePage;
  /** The menu items a custom page can sit under: address and name. */
  menu: [string, string][];
  onClose: () => void;
  onSave: (fields: SectionField[]) => Promise<void>;
}) {
  const [fields, setFields] = useState(
    () => page.settings ?? demoSettings(page),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const placement = fields.find((f) => f.key === "menuPlacement")?.value;
  const shown = fields
    .filter((f) => f.key !== "menuParent" || placement === "dropdown")
    .map((f) => (f.key === "menuParent" ? { ...f, options: menu } : f));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(fields);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Page settings"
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
      <FieldList
        fields={shown}
        onChange={(next) =>
          setFields(fields.map((f) => next.find((n) => n.key === f.key) ?? f))
        }
      />
      {page.status !== "draft" && !DEMO && (
        <p className="mt-4 text-sm text-stone">
          Saved with the page&apos;s draft. It goes live when you publish.
        </p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

const textIn = (fields: SectionField[], key: string) => {
  const field = fields.find((f) => f.key === key);
  return field ? fieldText(field) : "";
};

/** Lists published versions; pick one to compare with what you have now, then restore it if you want. */
export function HistoryDialog({
  page,
  current,
  onClose,
  onRestore,
  onRetry,
}: {
  page: SitePage;
  current: Section[];
  onClose: () => void;
  onRestore: (v: PageVersion) => void;
  onRetry: () => void | Promise<void>;
}) {
  const [pick, setPickRaw] = useState<PageVersion | null>(null);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const setPick = (v: PageVersion | null) => {
    setLoadErr(null);
    if (!v || DEMO || v.sections.length || v.number === undefined)
      return setPickRaw(v);
    getLiveVersionSections(page.id, v.number)
      .then((sections) => setPickRaw({ ...v, sections }))
      .catch((e) => (setPickRaw(v), setLoadErr(errorText(e))));
  };
  const diff = useMemo(() => {
    if (!pick) return [];
    const rows: { section: string; field: string; was: string; now: string }[] =
      [];
    for (const s of current) {
      const old = pick.sections.find((o) => o.id === s.id);
      if (!old) {
        rows.push({
          section: s.title,
          field: "Section",
          was: "(not there)",
          now: "Added",
        });
        continue;
      }
      for (const x of s.fields) {
        const was = textIn(old.fields, x.key);
        const now = fieldText(x);
        if (was !== now)
          rows.push({ section: s.title, field: x.label, was, now });
      }
      (s.slides ?? []).forEach((sl, n) => {
        const was = old.slides?.find((o) => o.id === sl.id);
        if (!was)
          return rows.push({
            section: s.title,
            field: `Slide ${n + 1}`,
            was: "(not there)",
            now: "Added",
          });
        for (const x of sl.fields) {
          const before = textIn(was.fields, x.key);
          const now = fieldText(x);
          if (before !== now)
            rows.push({
              section: `${s.title} · Slide ${n + 1}`,
              field: x.label,
              was: before,
              now,
            });
        }
      });
      const wasHidden = old.state === "hidden";
      const isHidden = s.state === "hidden";
      if (wasHidden !== isHidden)
        rows.push({
          section: s.title,
          field: "On the page",
          was: wasHidden ? "Hidden" : "Shown",
          now: isHidden ? "Hidden" : "Shown",
        });
    }
    for (const o of pick.sections)
      if (!current.some((s) => s.id === o.id))
        rows.push({
          section: o.title,
          field: "Section",
          was: "There",
          now: "(removed)",
        });
    return rows;
  }, [pick, current]);

  return (
    <Dialog
      title={pick ? `Compare with ${fmtDayTime(pick.at)}` : "Version history"}
      onClose={onClose}
      wide
      footer={
        pick ? (
          <>
            <Button variant="ghost" onClick={() => setPick(null)}>
              Back
            </Button>
            <Button variant="primary" onClick={() => onRestore(pick)}>
              {DEMO ? "Restore this version" : "Restore and publish"}
            </Button>
          </>
        ) : undefined
      }
    >
      {!pick ? (
        page.versionsFailed ? (
          <div className="text-sm" role="alert">
            <p className="text-danger">Couldn&apos;t load version history.</p>
            <Button className="mt-3 h-9 text-sm" onClick={() => void onRetry()}>
              Try again
            </Button>
          </div>
        ) : page.versions.length ? (
          <ul className="divide-y divide-black/[0.06] rounded-xl border border-[#e4e7ec]">
            {page.versions.map((v, i) => (
              <li
                key={v.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <span>
                  <span className="block font-medium">
                    {fmtDayTime(v.at)}{" "}
                    {i === 0 && (
                      <span className="ml-1 text-xs font-normal text-stone">
                        - live now
                      </span>
                    )}
                  </span>
                  <span className="text-stone">
                    {[v.by, v.note].filter(Boolean).join(" - ")}
                  </span>
                </span>
                <Button onClick={() => setPick(v)}>Compare</Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-stone">No published versions yet.</p>
        )
      ) : loadErr ? (
        <div className="text-sm" role="alert">
          <p className="text-danger">{loadErr}</p>
          <Button className="mt-3 h-9 text-sm" onClick={() => pick && setPick(pick)}>
            Try again
          </Button>
        </div>
      ) : diff.length === 0 ? (
        <p className="text-sm text-stone">
          This version is the same as what you have now.
        </p>
      ) : (
        <ul className="space-y-3">
          {diff.map((d, i) => (
            <li
              key={i}
              className="rounded-xl border border-[#e4e7ec] p-3 text-sm"
            >
              <p className="font-medium">
                {d.section} · {d.field}
              </p>
              <p className="mt-1.5 rounded bg-red-50 px-2 py-1 text-red-900 line-through decoration-red-300">
                {d.was || "(empty)"}
              </p>
              <p className="mt-1 rounded bg-green-50 px-2 py-1 text-green-900">
                {d.now || "(empty)"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
