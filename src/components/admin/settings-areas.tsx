"use client";

import { useTrailTitle } from "@/components/admin/trail";
import { useEffect, useState } from "react";
import { Check, Download, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";
import {
  addRedirect,
  deleteRedirect,
  erasePersonData,
  exportContent,
  exportPersonData,
  findPersonData,
  getGeneral,
  getNotifications,
  getPrivacy,
  listIntegrations,
  listPrivacyRequests,
  listRedirects,
  listTrash,
  previewRestore,
  restoreTrash,
  saveGeneral,
  saveNotifications,
  saveRetention,
  type General,
  type Notify,
  type NotifyRoute,
  type PersonData,
  type PrivacyOverview,
  type TrashItem,
} from "@/lib/admin/content";
import { listUsers, type TeamUser } from "@/lib/admin/team";
import { LinkInput } from "@/components/admin/link-picker";
import { MediaRow } from "@/components/admin/media-picker";
import { SETTINGS_AREAS } from "@/components/admin/settings";
import {
  Button,
  Card,
  CheckRow,
  CountChip,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  StatusPill,
  Table,
  downloadBlob,
  errorText,
  fmtAgo,
  fmtDate,
  inputClass,
  lagosDay,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

function SettingsHeader({ title, meta, actions }: { title: string; meta?: string; actions?: React.ReactNode }) {
  useTrailTitle(title);
  const icon = SETTINGS_AREAS.find((a) => a.title === title)?.icon;
  return <PageHeader title={title} icon={icon} chip={<CountChip>Site settings</CountChip>} meta={meta} actions={actions} />;
}

/** General, plus the search defaults for pages without their own title and description. */
export function GeneralSettings() {
  const { data, setData, error, loading, reload } = useAsync(getGeneral, [], "settings");
  const [g, setG] = useState<General | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setG(data ?? null), [data]);
  const dirty = JSON.stringify(g) !== JSON.stringify(data);

  async function save() {
    if (!g) return;
    setBusy(true);
    try {
      setData(await saveGeneral(g));
      showToast("Saved. The site shows it within five minutes.");
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (k: "siteName" | "tagline" | "title" | "description", label: string, max: number, hint?: string) =>
    g && (
      <label className="mt-4 block first:mt-0">
        <span className="flex justify-between text-sm font-medium">
          {label}
          {g[k].length > max * 0.8 && (
            <span className="font-normal text-stone">
              {g[k].length} of {max}
            </span>
          )}
        </span>
        {k === "description" ? (
          <textarea value={g[k]} rows={3} maxLength={max} onChange={(e) => setG({ ...g, [k]: e.target.value })} className={cn(textareaClass, "mt-1.5 resize-y")} />
        ) : (
          <input value={g[k]} maxLength={max} onChange={(e) => setG({ ...g, [k]: e.target.value })} className={cn(inputClass, "mt-1.5")} />
        )}
        {hint && <span className="mt-1 block text-xs text-stone">{hint}</span>}
      </label>
    );

  return (
    <div>
      <SettingsHeader
        title="General"
        meta="Site name, logo, favicon, share picture and search defaults"
        actions={
          <Button variant="primary" disabled={!dirty || busy || !g?.siteName.trim() || !g.tagline.trim()} onClick={save}>
            {busy ? "Saving…" : "Save"}
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="settings" />
      {g && (
        <div className="mt-4 space-y-4">
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
              <h2 className="mb-4 text-sm font-semibold">The firm</h2>
              {field("siteName", "Site name", 160, "Shown in link previews and the footer.")}
              {field("tagline", "Tagline", 300)}
            </section>
            <section className="rounded-2xl border border-[#eceef2] bg-white p-4">
              <h2 className="mb-1 text-sm font-semibold">What Google shows</h2>
              <p className="mb-4 text-xs text-stone">For pages without their own title and description. Fill in both, or leave both empty.</p>
              {field("title", "Page title", 120)}
              {field("description", "Description", 300, "About 150 characters.")}
              <div className="mt-4 rounded-xl bg-[#f9fafb] p-4">
                <p className="text-xs text-stone">spaajibade.com</p>
                <p className="text-[17px] text-[#1a0dab]">{g.title || g.siteName}</p>
                <p className="text-sm text-ink-700">{g.description || g.tagline}</p>
              </div>
            </section>
          </div>
          <Card title="Pictures">
            <MediaRow label="Logo" hint="The firm's logo is built in" value={g.logo} onChange={(logo) => setG({ ...g, logo })} />
            <MediaRow label="Favicon" hint="The small square picture in the browser tab" value={g.favicon} onChange={(favicon) => setG({ ...g, favicon })} />
            <MediaRow label="Share picture" hint="Shows when a page without its own is shared" value={g.shareImage} onChange={(shareImage) => setG({ ...g, shareImage })} />
          </Card>
        </div>
      )}
      {toast}
    </div>
  );
}

const loadNotifications = async () => {
  const [list, users] = await Promise.all([getNotifications(), listUsers()]);
  return { list, users: users.filter((u) => u.status === "active") };
};

/** Who is told about new bookings (per office), messages and posts sent for review. */
export function NotificationSettings() {
  const { data, setData, error, loading, reload } = useAsync(loadNotifications, []);
  const [list, setList] = useState<Notify[] | null>(null);
  const [adding, setAdding] = useState<Notify | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  useEffect(() => setList(data?.list ?? null), [data]);
  const dirty = JSON.stringify(list) !== JSON.stringify(data?.list);

  const change = (id: string, route: NotifyRoute) => setList((all) => all && all.map((n) => (n.id === id ? { ...n, route } : n)));

  async function save() {
    if (!list || !data) return;
    setBusy(true);
    try {
      setData({ ...data, list: await saveNotifications(list) });
      showToast("Saved. It applies from the next booking, message or post.");
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SettingsHeader
        title="Notifications"
        meta="Who is told about new bookings and messages"
        actions={
          <Button variant="primary" disabled={!dirty || busy} onClick={save}>
            {busy ? "Saving…" : "Save"}
          </Button>
        }
      />
      <LoadState loading={loading} error={error} onRetry={reload} label="notifications" />
      {list && data && (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
          {/* "Posts sent for review" is kept as the server has it but not shown: posts aren't reviewed in the admin. */}
          {list.filter((n) => n.id !== "reviews").map((n) => (
            <RouteCard key={n.id} item={n} users={data.users} onChange={(route) => change(n.id, route)} onAdd={() => setAdding(n)} />
          ))}
        </div>
      )}
      <p className="mt-4 text-sm text-stone">Bookings go to the office the client picked. People with an account choose what they hear about in My account.</p>
      {adding && data && (
        <AddPersonDialog
          title={adding.title}
          users={data.users.filter((u) => !adding.route.users.includes(u.id))}
          onClose={() => setAdding(null)}
          onAdd={({ user, email }) => {
            const { users, emails } = adding.route;
            change(adding.id, {
              ...adding.route,
              users: user ? [...users, user] : users,
              emails: email && !emails.includes(email) ? [...emails, email] : emails,
            });
            setAdding(null);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function RouteCard({ item, users, onChange, onAdd }: { item: Notify; users: TeamUser[]; onChange: (route: NotifyRoute) => void; onAdd: () => void }) {
  const { route } = item;
  const nobody = !route.users.length && !route.emails.length;
  const row = (key: string, name: string, detail: string, onRemove: () => void) => (
    <div key={key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[15px]">
      <span className="min-w-0">
        <span className="block truncate">{name}</span>
        <span className="block truncate text-xs text-stone">{detail}</span>
      </span>
      <button type="button" aria-label={`Stop telling ${name}`} onClick={onRemove} className="p-1 text-stone hover:text-danger">
        <Trash2 className="size-4" />
      </button>
    </div>
  );
  return (
    <Card title={item.title}>
      {route.users.map((id) => {
        const user = users.find((u) => u.id === id);
        return row(id, user?.name ?? "Someone who left", user?.email ?? "", () => onChange({ ...route, users: route.users.filter((x) => x !== id) }));
      })}
      {route.emails.map((email) => row(email, email, "Email only", () => onChange({ ...route, emails: route.emails.filter((x) => x !== email) })))}
      {nobody && <p className="px-4 py-3 text-sm text-[#8a5a00]">Nobody is told. Add someone so nothing is missed.</p>}
      <button type="button" onClick={onAdd} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-stone hover:text-ink">
        <Plus className="size-4" aria-hidden /> Add someone
      </button>
      <CheckRow label="By email" checked={route.email} onChange={(email) => onChange({ ...route, email })} />
      <CheckRow label="In the bell at the top" checked={route.bell} onChange={(bell) => onChange({ ...route, bell })} />
    </Card>
  );
}

function AddPersonDialog({ title, users, onClose, onAdd }: { title: string; users: TeamUser[]; onClose: () => void; onAdd: (who: { user?: string; email?: string }) => void }) {
  const [email, setEmail] = useState("");
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  return (
    <Dialog title={title} onClose={onClose}>
      {users.length > 0 && (
        <div className="max-h-[38vh] divide-y divide-black/[0.06] overflow-y-auto rounded-xl border border-[#e4e7ec]">
          {users.map((u) => (
            <button key={u.id} type="button" onClick={() => onAdd({ user: u.id })} className="flex w-full items-center justify-between gap-4 px-4 py-2.5 text-left text-[15px] hover:bg-[#f5f7fa]">
              {u.name}
              <span className="truncate text-xs text-stone">{u.email}</span>
            </button>
          ))}
        </div>
      )}
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onAdd({ email: email.trim().toLowerCase() });
        }}
      >
        <Field label="Or an inbox without an account">
          <span className="flex gap-2">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="lagosoffice@spaajibade.com" />
            <Button type="submit" variant="primary" className="h-11" disabled={!ok}>
              Add
            </Button>
          </span>
        </Field>
      </form>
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
        <div className="mt-4">
          <Table head={["Old link", "Goes to", "Used", "Added", ""]}>
            {list.map((r) => (
              <tr key={r.id} className="border-b border-[#f0f2f5] last:border-0">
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
        <LinkInput label="Goes to" value={to} onChange={setTo} />
      </Field>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

/** Terms of Service and Privacy Policy. Their editors are under Terms & Privacy; this links to them and the live pages. */
export function LegalSettings() {
  return (
    <div>
      <SettingsHeader title="Legal pages" meta="Terms of Service and Privacy Policy" />
      <div className="mt-4 space-y-4">
        <Card title="Pages" note={<>Edit them in <Link href="/admin/legal/" className="underline hover:opacity-70">Terms &amp; Privacy</Link>.</>}>
          {[
            ["Terms of Service", "/terms/"],
            ["Privacy Policy", "/privacy/"],
          ].map(([label, href]) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-4 px-4 py-3 text-[15px] hover:bg-[#f5f7fa]">
              {label}
              <span className="flex items-center gap-1.5 text-sm text-stone">
                spaajibade.com{href} <ExternalLink className="size-3.5" aria-hidden />
              </span>
            </a>
          ))}
        </Card>
        <Card title="Where they're linked">
          {["Footer, on every page", "Newsletter signup privacy line", "Discuss a Mandate form, step 1"].map((x) => (
            <p key={x} className="px-4 py-3 text-[15px]">
              {x}
            </p>
          ))}
        </Card>
      </div>
    </div>
  );
}

/** Which outside services are connected. They're set up on the server, so this only shows them. */
export function IntegrationSettings() {
  const { data, error, loading, reload } = useAsync(listIntegrations, []);
  const list = data ?? [];
  return (
    <div>
      <SettingsHeader title="Integrations" meta={data ? `${list.filter((i) => i.connected).length} of ${list.length} connected` : undefined} />
      <LoadState loading={loading} error={error} onRetry={reload} label="integrations" />
      {data && (
        <Card className="mt-4" note="These are connected by the website team, not from here.">
          {list.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-4 px-4 py-4">
              <span className="min-w-0">
                <span className="block font-semibold">{i.name}</span>
                <span className="block text-sm text-stone">{[i.text, i.detail].filter(Boolean).join(" · ")}</span>
              </span>
              <StatusPill tone={i.connected ? "green" : "outline"}>{i.connected ? "Connected" : "Not connected"}</StatusPill>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

/** A copy of everything the admin edits, as one file. */
export function ExportSettings() {
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const parts = ["Pages, shared blocks and settings", "Practice areas and Our People", "Insights & News", "Careers and Responsible Business", "The list of files in Media"];

  async function download() {
    setBusy(true);
    try {
      downloadBlob(await exportContent(), `spa-website-${lagosDay(new Date())}.json`);
      showToast("Downloaded. Keep it somewhere safe.");
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SettingsHeader title="Export and backup" meta="Download all content" />
      <div className="mt-4 space-y-4">
        <Card title="What's in the file" note="One JSON file. No client, subscriber or staff details are in it: export those from Subscribers.">
          {parts.map((p) => (
            <p key={p} className="flex items-center gap-2 px-4 py-3 text-[15px]">
              <Check className="size-4 text-success" aria-hidden /> {p}
            </p>
          ))}
        </Card>
        <Button variant="primary" disabled={busy} onClick={download}>
          <Download className="size-4" aria-hidden /> {busy ? "Getting it ready…" : "Download everything"}
        </Button>
      </div>
      {toast}
    </div>
  );
}

/** Someone asks the firm for their data, or to delete it (NDPA 2023): find, export, erase. Plus retention. */
export function PrivacySettings() {
  const overview = useAsync(getPrivacy, []);
  const requests = useAsync(listPrivacyRequests, []);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<PersonData | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [erased, setErased] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  async function run(step: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await step();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const find = () =>
    run(async () => {
      setErased(null);
      setResult(await findPersonData(query));
    });

  const exportCopy = (data: PersonData) =>
    run(async () => {
      downloadBlob(await exportPersonData(data), `personal-data-${lagosDay(new Date())}.json`);
      showToast("Copy downloaded. Send it to them securely.");
      void requests.reload();
    });

  const erase = (data: PersonData) =>
    run(async () => {
      setConfirm(false);
      await erasePersonData(data.query);
      setErased(data.query);
      setResult(null);
      setQuery("");
      void requests.reload();
    });

  return (
    <div>
      <SettingsHeader title="Privacy and data" meta="One person's data, how long things are kept, and the log (NDPA 2023)" />
      <div className="mt-4 space-y-4">
        <section>
          <h2 className="mb-2 text-sm font-semibold">Find one person&apos;s data</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void find();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone" aria-hidden />
              <input required minLength={5} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Their email address or phone number" className={cn(inputClass, "pl-9")} aria-label="Email address or phone number" />
            </div>
            <Button type="submit" variant="primary" className="h-11" disabled={busy}>
              Find
            </Button>
          </form>
          {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        </section>

        {result && (
          <>
            <Card title={result.places.length ? `Found in ${result.places.length} ${result.places.length === 1 ? "place" : "places"}` : "Nothing found"}>
              {result.places.map((p) => (
                <div key={p.where} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                  <span>
                    {p.where} ({p.count})
                  </span>
                  <span className="truncate text-stone">{p.detail}</span>
                </div>
              ))}
              {!result.places.length && <p className="px-4 py-3 text-[15px] text-stone">The site holds nothing for {result.query}.</p>}
            </Card>
            {result.places.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => exportCopy(result)}>
                  <Download className="size-4" aria-hidden /> Export a copy
                </Button>
                <Button variant="danger" disabled={busy} onClick={() => setConfirm(true)}>
                  Erase everything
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

        {overview.data && (
          <Retention
            overview={overview.data}
            onSaved={(next) => {
              overview.setData(next);
              showToast("Saved. The daily clean-up uses it from now on.");
            }}
          />
        )}
        <LoadState loading={overview.loading} error={overview.error} onRetry={overview.reload} label="retention" />

        {requests.data && (
          <Card title="Request log" note="Removals, copies and erasures. No personal details are kept.">
            {requests.data.map((r) => (
              <div key={r.id} className="flex justify-between gap-4 px-4 py-3 text-[15px]">
                <span className="min-w-0">
                  {r.kind} · {r.records} {r.records === 1 ? "record" : "records"}
                  {r.note && <span className="block truncate text-sm text-stone">{r.note}</span>}
                </span>
                <span className="shrink-0 text-right text-sm text-stone">
                  {r.by}
                  <span className="block">{fmtDate(r.at)}</span>
                </span>
              </div>
            ))}
            {!requests.data.length && <p className="px-4 py-3 text-[15px] text-stone">No requests yet.</p>}
          </Card>
        )}
      </div>
      {confirm && result && (
        <Dialog
          title={`Erase ${result.query}?`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => erase(result)}>
                Erase for good
              </Button>
            </>
          }
        >
          <p className="text-[15px]">
            This clears them from {result.places.map((p) => p.where.toLowerCase()).join(", ")}. Past bookings stay in the calendar as “Erased client”. It can&apos;t be undone, and it skips Trash.
          </p>
          <p className="mt-2 text-sm text-stone">Export a copy first if they asked for one.</p>
        </Dialog>
      )}
      {toast}
    </div>
  );
}

const KEEP_FOR: [number, string][] = [
  [180, "6 months"],
  [365, "1 year"],
  [730, "2 years"],
  [1095, "3 years"],
  [1825, "5 years"],
  [2555, "7 years"],
];

/** How long bookings and messages are kept. A shorter time deletes older ones tonight, so it asks first. */
function Retention({ overview, onSaved }: { overview: PrivacyOverview; onSaved: (next: PrivacyOverview) => void }) {
  const [keep, setKeep] = useState(overview.retention);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = overview.retention;
  const dirty = keep.messagesDays !== now.messagesDays || keep.bookingsNotEngagedDays !== now.bookingsNotEngagedDays;
  const shorter = keep.messagesDays < now.messagesDays || keep.bookingsNotEngagedDays < now.bookingsNotEngagedDays;

  async function save() {
    setConfirm(false);
    setError(null);
    try {
      onSaved(await saveRetention(keep));
    } catch (err) {
      setError(errorText(err));
    }
  }

  const row = (key: keyof typeof keep, label: string) => (
    <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
      {label}
      <select value={keep[key]} onChange={(e) => setKeep({ ...keep, [key]: Number(e.target.value) })} className="bg-transparent text-right text-stone outline-none">
        {!KEEP_FOR.some(([days]) => days === keep[key]) && <option value={keep[key]}>{keep[key]} days</option>}
        {KEEP_FOR.map(([days, name]) => (
          <option key={days} value={days}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <Card title="How long things are kept" note="Older ones are deleted by themselves every day.">
        {row("bookingsNotEngagedDays", "Bookings that didn't become clients")}
        {row("messagesDays", "Messages")}
        <p className="flex justify-between gap-4 px-4 py-3 text-[15px]">
          Trash <span className="text-stone">30 days</span>
        </p>
        {dirty && (
          <div className="flex justify-end gap-2 px-4 py-3">
            <Button variant="ghost" className="h-9 text-sm" onClick={() => setKeep(now)}>
              Cancel
            </Button>
            <Button variant="primary" className="h-9 text-sm" onClick={() => (shorter ? setConfirm(true) : save())}>
              Save
            </Button>
          </div>
        )}
      </Card>
      {error && <p className="text-sm text-danger">{error}</p>}
      <Card title={`Consent, last ${overview.consents.days} days`} note="Each booking and sign-up keeps the wording the person agreed to.">
        <p className="flex justify-between gap-4 px-4 py-3 text-[15px]">
          Bookings <span className="text-stone">{overview.consents.bookings}</span>
        </p>
        <p className="flex justify-between gap-4 px-4 py-3 text-[15px]">
          Newsletter sign-ups <span className="text-stone">{overview.consents.subscribers}</span>
        </p>
      </Card>
      {confirm && (
        <Dialog
          title="Keep them for less time?"
          onClose={() => setConfirm(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={save}>
                Save and delete older ones
              </Button>
            </>
          }
        >
          <p className="text-[15px]">Anything older than the new time is deleted at the next daily clean-up, and can&apos;t be brought back.</p>
        </Dialog>
      )}
    </>
  );
}

/** Deleted items, kept for 30 days. Then they go by themselves. */
export function TrashSettings() {
  const { data, setData, error, loading, reload } = useAsync(listTrash, []);
  const [restoring, setRestoring] = useState<TrashItem | null>(null);
  const [toast, showToast] = useToast();
  const list = data ?? [];
  return (
    <div>
      <SettingsHeader title="Trash" meta="Deleted items are kept for 30 days, then removed for good" />
      <LoadState loading={loading} error={error} onRetry={reload} label="Trash" />
      {data && (
        <div className="mt-4">
          <Table head={["Item", "Deleted", "Kept for", ""]}>
            {list.map((t) => (
              <tr key={t.id} className="border-b border-[#f0f2f5] last:border-0">
                <td className="py-3.5 pl-5 pr-4 font-medium">{t.label}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-stone">
                  By {t.deletedBy} · {fmtAgo(t.deletedAt)}
                </td>
                <td className={cn("whitespace-nowrap px-4 py-3.5", t.daysLeft <= 5 ? "text-danger" : "text-stone")}>
                  {t.daysLeft} {t.daysLeft === 1 ? "day" : "days"} more
                </td>
                <td className="whitespace-nowrap pr-4 text-right">
                  <Button className="h-8 px-3 text-sm" onClick={() => setRestoring(t)}>
                    Restore
                  </Button>
                </td>
              </tr>
            ))}
            {!list.length && <EmptyRow colSpan={4}>Trash is empty.</EmptyRow>}
          </Table>
        </div>
      )}
      {restoring && (
        <RestoreDialog
          item={restoring}
          onClose={() => setRestoring(null)}
          onRestored={(done) => {
            setData(list.filter((x) => x.id !== restoring.id));
            setRestoring(null);
            showToast(done);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function RestoreDialog({ item, onClose, onRestored }: { item: TrashItem; onClose: () => void; onRestored: (done: string) => void }) {
  const { data: comesBackWith } = useAsync(() => previewRestore(item.id), [item.id]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function restore(as: "draft" | "live") {
    setBusy(true);
    setError(null);
    try {
      await restoreTrash(item.id, as);
      if (!item.canBeLive) onRestored(`${item.label} is back in Media.`);
      else onRestored(as === "live" ? `${item.label} is back on the site.` : `${item.label} is back as a draft. Publish it when it's ready.`);
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Restore this?"
      onClose={onClose}
      footer={
        item.canBeLive ? (
          <>
            <Button disabled={busy} onClick={() => restore("live")}>
              Put back on the site
            </Button>
            <Button variant="primary" disabled={busy} onClick={() => restore("draft")}>
              Restore as a draft
            </Button>
          </>
        ) : (
          <Button variant="primary" disabled={busy} onClick={() => restore("live")}>
            Restore
          </Button>
        )
      }
    >
      <p className="text-[15px] font-medium">{item.label}</p>
      {item.canBeLive && <p className="mt-1 text-sm text-stone">A draft lets you check it before anyone sees it.</p>}
      {!!comesBackWith?.length && (
        <Card title="Comes back with" className="mt-4">
          {comesBackWith.map((row) => (
            <div key={row.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
              {row.label} <span className="text-right text-stone">{row.value}</span>
            </div>
          ))}
        </Card>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
