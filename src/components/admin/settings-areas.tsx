"use client";

import { useEffect, useState } from "react";
import { Check, Download, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  addRedirect,
  deleteRedirect,
  erasePersonData,
  findPersonData,
  getGeneral,
  getNotifications,
  listIntegrations,
  listRedirects,
  listTrash,
  purgeTrash,
  restoreTrash,
  saveGeneral,
  saveNotifications,
  setIntegration,
  type General,
  type Integration,
  type Notify,
} from "@/lib/admin/content";
import {
  BackLink,
  Button,
  Card,
  ConfirmPublish,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  StatusPill,
  Table,
  errorText,
  fmtAgo,
  fmtDate,
  inputClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

function SettingsHeader({ title, meta, actions }: { title: string; meta?: string; actions?: React.ReactNode }) {
  return (
    <>
      <BackLink href="/admin/settings/">Site settings</BackLink>
      <div className="mt-4">
        <PageHeader title={title} chip={<CountChip>Settings</CountChip>} meta={meta} actions={actions} />
      </div>
    </>
  );
}

/** General, plus the search defaults (page title template and description). */
export function GeneralSettings() {
  const { data, setData, error, loading, reload } = useAsync(getGeneral, [], "settings");
  const [g, setG] = useState<General | null>(null);
  const [toast, showToast] = useToast();
  useEffect(() => setG(data ?? null), [data]);
  const dirty = JSON.stringify(g) !== JSON.stringify(data);
  const field = (k: keyof General, label: string, hint?: string, long?: boolean) =>
    g && (
      <label className="block px-4 py-3">
        <span className="text-sm text-stone">{label}</span>
        {long ? (
          <textarea value={g[k]} rows={2} onChange={(e) => setG({ ...g, [k]: e.target.value })} className="mt-1 w-full resize-y bg-transparent text-[15px] leading-6 outline-none" />
        ) : (
          <input value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} className="mt-1 w-full bg-transparent text-[15px] outline-none" />
        )}
        {hint && <span className="mt-1 block text-xs text-stone">{hint}</span>}
      </label>
    );
  return (
    <div>
      <SettingsHeader
        title="General"
        meta="Site name, logo, favicon, default share image and search defaults"
        actions={
          <Button
            variant="primary"
            disabled={!dirty}
            onClick={async () => {
              try {
                setData(await saveGeneral(g!));
                showToast("Saved. Pages pick it up on their next publish.");
              } catch (err) {
                showToast(errorText(err));
              }
            }}
          >
            Save
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="settings" />
      {g && (
        <div className="mt-7 max-w-2xl space-y-6">
          <Card title="Site">
            {field("siteName", "Site name", "Shown in link previews and the browser tab.")}
            {field("tagline", "Tagline")}
            <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
              <span>Logo, favicon and share image</span>
              <span className="text-sm text-stone">From the Media library</span>
            </div>
          </Card>
          <Card title="Search defaults" note="Used when a page has no title or description of its own. %s is the page's title.">
            {field("titleTemplate", "Page title")}
            {field("description", "Description", "About 150 characters. Shown under the link in Google.", true)}
          </Card>
          <section>
            <h2 className="mb-2 text-sm font-semibold">Google preview</h2>
            <div className="rounded-xl border border-black/10 bg-white p-4">
              <p className="text-xs text-stone">spaajibade.com › about-us</p>
              <p className="text-[17px] text-[#1a0dab]">{g.titleTemplate.replace("%s", "About Us")}</p>
              <p className="text-sm text-ink-700">{g.description}</p>
            </div>
          </section>
        </div>
      )}
      {toast}
    </div>
  );
}

/** Who is told about new bookings and messages, per office. */
export function NotificationSettings() {
  const { data, setData, error, loading, reload } = useAsync(getNotifications, []);
  const [list, setList] = useState<Notify[] | null>(null);
  const [adding, setAdding] = useState<{ office: Notify["office"]; kind: "bookings" | "messages" } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setList(data ?? null), [data]);
  const dirty = JSON.stringify(list) !== JSON.stringify(data);
  const diff: [string, string][] =
    list && data
      ? list.flatMap((n, i) =>
          (["bookings", "messages"] as const)
            .filter((k) => n[k].join() !== data[i]?.[k].join())
            .map((k) => [`${n.office}: new ${k}`, n[k].join(", ") || "Nobody"] as [string, string]),
        )
      : [];
  return (
    <div>
      <SettingsHeader
        title="Notifications"
        meta="Who hears about bookings and messages, in each office"
        actions={
          <Button variant="primary" disabled={!dirty} onClick={() => setConfirm(true)}>
            Save
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="notifications" />
      {list && (
        <div className="mt-7 grid gap-6 lg:grid-cols-3">
          {list.map((n, i) => (
            <Card key={n.office} title={`${n.office} office`}>
              {(["bookings", "messages"] as const).map((k) => (
                <div key={k} className="px-4 py-3">
                  <p className="text-sm text-stone">New {k}</p>
                  <ul className="mt-1.5 space-y-1">
                    {n[k].map((email) => (
                      <li key={email} className="flex items-center justify-between gap-2 text-[15px]">
                        <span className="min-w-0 truncate">{email}</span>
                        <button
                          type="button"
                          aria-label={`Stop emailing ${email} about ${k}`}
                          onClick={() => setList(list.map((x, j) => (j === i ? { ...x, [k]: x[k].filter((e) => e !== email) } : x)))}
                          className="text-stone hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => setAdding({ office: n.office, kind: k })} className="mt-1.5 flex items-center gap-1 text-sm text-stone hover:text-ink">
                    <Plus className="size-3.5" aria-hidden /> Add someone
                  </button>
                </div>
              ))}
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-sm text-stone">Bookings go to the office the client picked. Messages go to Lagos unless they&apos;re forwarded.</p>
      {adding && list && (
        <AddEmailDialog
          title={`${adding.office}: new ${adding.kind}`}
          onClose={() => setAdding(null)}
          onAdd={(email) => {
            setList(list.map((x) => (x.office === adding.office && !x[adding.kind].includes(email) ? { ...x, [adding.kind]: [...x[adding.kind], email] } : x)));
            setAdding(null);
          }}
        />
      )}
      {confirm && list && (
        <ConfirmPublish
          title="Save who is told?"
          text="From the next booking or message."
          changes={diff}
          action="Save"
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              setData(await saveNotifications(list));
              setConfirm(false);
              showToast("Saved. The next booking or message goes to the new list.");
            } catch (err) {
              showToast(errorText(err));
            }
          }}
        />
      )}
      {toast}
    </div>
  );
}

function AddEmailDialog({ title, onClose, onAdd }: { title: string; onClose: () => void; onAdd: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!ok} onClick={() => onAdd(email.trim().toLowerCase())}>
            Add
          </Button>
        </>
      }
    >
      <Field label="Email">
        <input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="name@spaajibade.com" />
      </Field>
    </Dialog>
  );
}

/** Old link → new link. Covers renamed pages and the old WordPress /wp-content/ PDFs. */
export function RedirectSettings() {
  const { data, setData, error, loading, reload } = useAsync(listRedirects, []);
  const [adding, setAdding] = useState(false);
  const [toast, showToast] = useToast();
  const list = data ?? [];
  return (
    <div>
      <SettingsHeader
        title="Redirects"
        meta="Old link to new link, so bookmarks and Google results keep working"
        actions={
          <Button variant="primary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add redirect
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="redirects" />
      {data && (
        <div className="mt-7">
          <Table head={["Old link", "Goes to", "Used", "Added", ""]}>
            {list.map((r) => (
              <tr key={r.id} className="border-b border-black/[0.06] last:border-0">
                <td className="max-w-[260px] truncate py-3.5 pl-5 pr-4 font-medium" title={r.from}>
                  {r.from}
                </td>
                <td className="max-w-[220px] truncate px-4 py-3.5 text-stone" title={r.to}>
                  {r.to}
                </td>
                <td className="px-4 py-3.5 text-stone">{r.hits.toLocaleString("en-GB")}×</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-stone">{fmtDate(r.addedAt)}</td>
                <td className="pr-4 text-right">
                  <button
                    type="button"
                    aria-label={`Remove the redirect from ${r.from}`}
                    onClick={async () => {
                      try {
                        await deleteRedirect(r.id);
                        setData(list.filter((x) => x.id !== r.id));
                        showToast(`${r.from} no longer redirects.`);
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                    className="p-1.5 text-stone hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!list.length && <EmptyRow colSpan={5}>No redirects yet.</EmptyRow>}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">When you rename a page, its old link is added here for you.</p>
        </div>
      )}
      {adding && (
        <RedirectDialog
          onClose={() => setAdding(false)}
          onAdd={async (from, to) => {
            const r = await addRedirect(from, to);
            setData([r, ...list]);
            setAdding(false);
            showToast(`${r.from} now goes to ${r.to}.`);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function RedirectDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (from: string, to: string) => Promise<void> }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      title="Add a redirect"
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={busy || !from.trim() || !to.trim() || from.trim() === to.trim()}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onAdd(from.trim(), to.trim());
              } catch (err) {
                setError(errorText(err));
                setBusy(false);
              }
            }}
          >
            Add redirect
          </Button>
        </>
      }
    >
      <Field label="Old link" hint="The path only, e.g. /wp-content/uploads/2023/05/Firm-Profile.pdf">
        <input value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} autoFocus />
      </Field>
      <Field label="Goes to" hint="A page on this site, or a full https:// link.">
        <input value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} placeholder="/our-people/" />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** Terms of Service and Privacy Policy. Their editors are in part 1 of the design; this links to them and the live pages. */
export function LegalSettings() {
  return (
    <div>
      <SettingsHeader title="Legal pages" meta="Terms of Service and Privacy Policy" />
      <div className="mt-7 max-w-2xl space-y-6">
        <Card title="Pages" note="Editing them happens in Website › Terms & Privacy, which is still to be built (part 1 of the design).">
          {[
            ["Terms of Service", "/terms/"],
            ["Privacy Policy", "/privacy/"],
          ].map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-4 px-4 py-3 text-[15px] hover:bg-black/[0.02]">
              {label}
              <span className="flex items-center gap-1.5 text-sm text-stone">
                spaajibade.com{href} <ExternalLink className="size-3.5" aria-hidden />
              </span>
            </a>
          ))}
        </Card>
        <Card title="Where they're linked">
          {["Footer, on every page", "Newsletter signup privacy line", "Discuss a Mandate form, step 1", "SPAACO AI chat window"].map((x) => (
            <p key={x} className="px-4 py-3 text-[15px]">
              {x}
            </p>
          ))}
        </Card>
      </div>
    </div>
  );
}

/** Cloudinary, email platform, Microsoft 365 calendar, analytics. */
export function IntegrationSettings() {
  const { data, setData, error, loading, reload } = useAsync(listIntegrations, []);
  const [connecting, setConnecting] = useState<Integration | null>(null);
  const [toast, showToast] = useToast();
  const list = data ?? [];
  return (
    <div>
      <SettingsHeader title="Integrations" meta={data ? `${list.filter((i) => i.connected).length} of ${list.length} connected` : undefined} />
      <LoadState loading={loading} error={error} onRetry={reload} label="integrations" />
      {data && (
        <Card className="mt-7 max-w-2xl">
          {list.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-4 px-4 py-4">
              <span className="min-w-0">
                <span className="block font-semibold">{i.name}</span>
                <span className="block text-sm text-stone">{i.connected ? `Connected · ${i.account}` : i.text}</span>
              </span>
              {i.connected ? (
                <span className="flex items-center gap-3">
                  <StatusPill tone="green">Connected</StatusPill>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Disconnect ${i.name}? ${i.id === "calendar" ? "New bookings stop going into lawyers' calendars." : ""}`)) return;
                      try {
                        setData(await setIntegration(i.id, false));
                        showToast(`${i.name} disconnected.`);
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                    className="text-sm text-stone hover:text-danger"
                  >
                    Disconnect
                  </button>
                </span>
              ) : (
                <Button className="h-9 text-sm" onClick={() => setConnecting(i)}>
                  Connect
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}
      {connecting && (
        <ConnectDialog
          integration={connecting}
          onClose={() => setConnecting(null)}
          onConnected={async (account) => {
            try {
              setData(await setIntegration(connecting.id, true, account));
              showToast(`${connecting.name} connected.`);
            } catch (err) {
              showToast(errorText(err));
            }
            setConnecting(null);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function ConnectDialog({ integration, onClose, onConnected }: { integration: Integration; onClose: () => void; onConnected: (account: string) => void }) {
  const [step, setStep] = useState<"what" | "permissions">("what");
  const calendar = integration.id === "calendar";
  const syncs = calendar
    ? ["Confirmed bookings go into the booked lawyer's Outlook calendar", "Each confirmed booking gets a Teams link", "Busy times in Outlook are blocked in Book Time", "Nothing else in their mailbox is read"]
    : ["Visits and popular pages", "No names or emails are sent"];
  return (
    <Dialog
      title={step === "what" ? `Connect ${integration.name}` : "Microsoft asks you to allow"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {step === "what" && calendar ? (
            <Button variant="primary" onClick={() => setStep("permissions")}>
              Continue to Microsoft
            </Button>
          ) : (
            <Button variant="primary" onClick={() => onConnected(calendar ? "spaajibade.com (Microsoft 365)" : "spaajibade.com")}>
              {calendar ? "Allow" : "Connect"}
            </Button>
          )}
        </>
      }
    >
      {step === "what" ? (
        <>
          <p className="text-sm text-stone">What syncs:</p>
          <ul className="mt-3 space-y-2">
            {syncs.map((s) => (
              <li key={s} className="flex gap-2 text-[15px]">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {s}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="text-sm text-stone">An administrator of the firm&apos;s Microsoft 365 signs in and allows:</p>
          <Card className="mt-3">
            {["Read and write calendars of bookable lawyers", "Create online meetings (Teams)", "Sign in and read the user profile"].map((p) => (
              <p key={p} className="px-4 py-3 text-[15px]">
                {p}
              </p>
            ))}
          </Card>
          <p className="mt-3 text-xs text-stone">In demo mode this pretends Microsoft said yes. The real sign-in opens Microsoft&apos;s own page.</p>
        </>
      )}
    </Dialog>
  );
}

/** Download everything: pages, people, posts, media list, bookings, messages, subscribers. */
export function ExportSettings() {
  const [toast, showToast] = useToast();
  const parts = ["Pages and shared blocks", "Our People", "Insights & News", "Media list (files stay on Cloudinary)", "Bookings and messages", "Subscribers, with consent records"];
  return (
    <div>
      <SettingsHeader title="Export and backup" meta="Download all content" />
      <div className="mt-7 max-w-2xl space-y-6">
        <Card title="Download all content" note="A .zip of spreadsheets and JSON files. It can take a few minutes; we email you the link.">
          {parts.map((p) => (
            <p key={p} className="flex items-center gap-2 px-4 py-3 text-[15px]">
              <Check className="size-4 text-stone" aria-hidden /> {p}
            </p>
          ))}
        </Card>
        <Button variant="primary" onClick={() => showToast("Export started. We'll email you the link when it's ready.")}>
          <Download className="size-4" aria-hidden /> Export everything
        </Button>
        <Card title="Nightly backup">
          <div className="flex justify-between px-4 py-3 text-[15px]">
            Last backup <span className="text-stone">{fmtAgo(new Date(new Date().setHours(2, 0, 0, 0)).toISOString())}</span>
          </div>
          <div className="flex justify-between px-4 py-3 text-[15px]">
            Kept for <span className="text-stone">30 days</span>
          </div>
        </Card>
      </div>
      {toast}
    </div>
  );
}

/** Someone asks the firm for their data, or to delete it (NDPA 2023): find, export, erase. */
export function PrivacySettings() {
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Awaited<ReturnType<typeof findPersonData>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [erased, setErased] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErased(null);
    try {
      setResult(await findPersonData(email));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  function exportCopy() {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `data-${result.email}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    showToast("Copy exported. Send it to them securely.");
  }

  return (
    <div>
      <SettingsHeader title="Privacy and data" meta="Consent log, retention, and one person's data (NDPA 2023)" />
      <div className="mt-7 max-w-2xl space-y-6">
        <section>
          <h2 className="mb-2 text-sm font-semibold">Find one person&apos;s data</h2>
          <form onSubmit={find} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone" aria-hidden />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Their email address" className={cn(inputClass, "pl-9")} aria-label="Email address" />
            </div>
            <Button type="submit" variant="primary" disabled={busy}>
              Find
            </Button>
          </form>
          <p className="mt-1.5 text-xs text-stone">Try chiamaka.obi@example.com with the sample data.</p>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </section>

        {result && !erased && (
          <>
            <Card title={result.places.length ? `Found in ${result.places.length} ${result.places.length === 1 ? "place" : "places"}` : "Nothing found"}>
              {result.places.map((p) => (
                <div key={p.where} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                  <span>{p.where}</span>
                  <span className="truncate text-stone">{p.detail}</span>
                </div>
              ))}
              {!result.places.length && <p className="px-4 py-3 text-[15px] text-stone">The site holds nothing for {result.email}.</p>}
            </Card>
            {result.places.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={exportCopy}>
                  <Download className="size-4" aria-hidden /> Export a copy
                </Button>
                <Button variant="danger" onClick={() => setConfirm(true)}>
                  Erase
                </Button>
              </div>
            )}
          </>
        )}
        {erased && (
          <p className="rounded-xl border border-success/30 bg-[#e4f4ea] p-4 text-[15px]">
            Erased everything for {erased}. The erasure is logged, without their details.
          </p>
        )}

        <Card title="Retention">
          {[
            ["AI chats", "90 days"],
            ["Bookings and messages", "2 years after the last contact"],
            ["Subscribers", "Until they unsubscribe"],
            ["Trash", "30 days"],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between px-4 py-3 text-[15px]">
              {k} <span className="text-stone">{v}</span>
            </div>
          ))}
        </Card>
      </div>
      {confirm && result && (
        <Dialog
          title={`Erase ${result.email}?`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  try {
                    await erasePersonData(result.email);
                    setErased(result.email);
                    setConfirm(false);
                    setResult(null);
                    setEmail("");
                  } catch (err) {
                    showToast(errorText(err));
                  }
                }}
              >
                Erase for good
              </Button>
            </>
          }
        >
          <p className="text-[15px]">
            This removes them from {result.places.map((p) => p.where).join(", ")}. It can&apos;t be undone, and it skips Trash.
          </p>
          <p className="mt-2 text-sm text-stone">Export a copy first if they asked for one.</p>
        </Dialog>
      )}
      {toast}
    </div>
  );
}

/** Deleted items, kept for 30 days. Restore puts an item back as a draft. */
export function TrashSettings() {
  const { data, setData, error, loading, reload } = useAsync(listTrash, []);
  const [toast, showToast] = useToast();
  const list = data ?? [];
  return (
    <div>
      <SettingsHeader title="Trash" meta="Deleted items, kept for 30 days" />
      <LoadState loading={loading} error={error} onRetry={reload} label="Trash" />
      {data && (
        <div className="mt-7">
          <Table head={["Item", "Deleted", "Kept for", ""]}>
            {list.map((t) => (
              <tr key={t.id} className="border-b border-black/[0.06] last:border-0">
                <td className="py-3.5 pl-5 pr-4 font-medium">{t.label}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-stone">
                  Deleted by {t.deletedBy} · {fmtAgo(t.deletedAt)}
                </td>
                <td className={cn("whitespace-nowrap px-4 py-3.5", t.daysLeft <= 5 ? "text-danger" : "text-stone")}>{t.daysLeft} days left</td>
                <td className="whitespace-nowrap pr-4 text-right">
                  <Button
                    className="h-8 px-3 text-sm"
                    onClick={async () => {
                      try {
                        await restoreTrash(t.id);
                        setData(list.filter((x) => x.id !== t.id));
                        showToast(`Restored as a draft: ${t.label}. Publish it when it's ready.`);
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                  >
                    Restore as draft
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete ${t.label} for good`}
                    onClick={async () => {
                      if (!window.confirm(`Delete “${t.label}” for good? This can't be undone.`)) return;
                      try {
                        await purgeTrash(t.id);
                        setData(list.filter((x) => x.id !== t.id));
                        showToast("Deleted for good.");
                      } catch (err) {
                        showToast(errorText(err));
                      }
                    }}
                    className="ml-2 p-1.5 text-stone hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </td>
              </tr>
            ))}
            {!list.length && <EmptyRow colSpan={4}>Trash is empty.</EmptyRow>}
          </Table>
        </div>
      )}
      {toast}
    </div>
  );
}
