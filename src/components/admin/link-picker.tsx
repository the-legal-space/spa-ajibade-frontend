"use client";

import { useEffect, useState } from "react";
import { Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { findLinkTargets, type LinkTarget } from "@/lib/admin/links";
import {
  Button,
  Dialog,
  Field,
  SearchBox,
  Segmented,
  errorText,
  inputClass,
} from "@/components/admin/ui";

/** A link box: paste an address, or press "Pick a page" and choose from the site, so nobody types a path. */
export function LinkInput({
  value,
  onChange,
  label,
  placeholder = "Pick a page or paste a link",
}: {
  value: string;
  onChange: (href: string) => void;
  label: string;
  placeholder?: string;
}) {
  const [picking, setPicking] = useState(false);
  return (
    <span className="flex gap-2">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={inputClass}
      />
      <Button className="h-11 shrink-0" onClick={() => setPicking(true)}>
        <Link2 className="size-4" aria-hidden /> Pick a page
      </Button>
      {picking && (
        <LinkPickDialog
          onClose={() => setPicking(false)}
          onPick={(href) => {
            onChange(href);
            setPicking(false);
          }}
        />
      )}
    </span>
  );
}

export function LinkPickDialog({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (href: string, title: string) => void;
}) {
  const [tab, setTab] = useState<"site" | "web">("site");
  const [q, setQ] = useState("");
  const [targets, setTargets] = useState<LinkTarget[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [address, setAddress] = useState("https://");

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      findLinkTargets(q.trim()).then(
        (found) => {
          if (!current) return;
          setTargets(found);
          setError(null);
        },
        (err) => current && setError(errorText(err)),
      );
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [q]);

  const groups = [...new Set(targets?.map((t) => t.group))];
  const validAddress = /^(https?:\/\/\S+\.\S+|mailto:\S+@\S+|tel:\+?[\d ]+)$/;

  return (
    <Dialog title="Where should it go?" onClose={onClose} wide>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: "site", label: "On this site" },
          { value: "web", label: "Another website" },
        ]}
      />
      {tab === "site" ? (
        <div className="mt-4">
          <SearchBox
            value={q}
            onChange={setQ}
            placeholder="Search pages, people, practice areas and posts"
          />
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
          {targets && !targets.length && (
            <p className="mt-4 text-sm text-stone">Nothing matches “{q}”.</p>
          )}
          <div className="mt-3 max-h-[46vh] overflow-y-auto">
            {groups.map((group) => (
              <div key={group} className="pb-2">
                <p className="px-2 py-1 text-xs font-semibold text-stone">
                  {group}
                </p>
                {targets
                  ?.filter((t) => t.group === group)
                  .map((t) => (
                    <button
                      key={t.path}
                      type="button"
                      onClick={() => onPick(t.path, t.title)}
                      className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2 text-left text-[15px] hover:bg-black/[0.05]"
                    >
                      <span className="truncate">{t.title}</span>
                      <span
                        className={cn(
                          "shrink-0 text-xs",
                          t.warning ? "text-[#8a5a00]" : "text-stone",
                        )}
                      >
                        {t.warning ?? t.path}
                      </span>
                    </button>
                  ))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <Field
            label="Address"
            hint="Copy it from the browser. mailto: and tel: work too."
          >
            <input
              autoFocus
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              disabled={!validAddress.test(address.trim())}
              onClick={() => onPick(address.trim(), address.trim())}
            >
              Use this address
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
