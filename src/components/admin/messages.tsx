"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronLeft, CheckCircle2, CornerUpLeft, Forward, Inbox, Mail, Phone, RotateCcw } from "lucide-react";
import { useTrailTitle } from "@/components/admin/trail";
import { cn } from "@/lib/utils";
import {
  MESSAGE_STATUS_LABEL,
  OFFICES,
  getMessage,
  listMessages,
  updateMessage,
  type FirmMessage,
  type MessageChange,
  type MessageStatus,
  type Office,
} from "@/lib/admin/data";
import {
  Button,
  CountChip,
  CheckRow,
  Dialog,
  Field,
  LoadState,
  PageHeader,
  SearchBox,
  StatusPill,
  errorText,
  fmtReceived,
  textareaClass,
  useAsync,
  useToast,
  type Tone,
} from "@/components/admin/ui";

const TONE: Record<MessageStatus, Tone> = { new: "new", replied: "dot", forwarded: "outline", handled: "green" };
const Pill = ({ status }: { status: MessageStatus }) => <StatusPill tone={TONE[status]}>{MESSAGE_STATUS_LABEL[status]}</StatusPill>;
const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("")
    .toUpperCase();
/** Opens a message beside the list (on a phone, in place of the list). */
const openHref = (m: FirmMessage) => `/admin/messages/?id=${encodeURIComponent(m.id)}`;

const FILTERS: { value: "all" | MessageStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "new", label: "New" },
  { value: "replied", label: "Replied" },
  { value: "forwarded", label: "Forwarded" },
  { value: "handled", label: "Handled" },
];

function Avatar({ name, size = "md" }: { name: string; size?: "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-cobalt-50 font-semibold text-cobalt",
        size === "lg" ? "size-11 text-sm" : "size-9 text-xs",
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

/**
 * Inbox › Messages: what people send through "Message the firm". The list sits on the left and the open message
 * on the right; on a phone the open message takes the whole screen, with a way back to the list. The old
 * /admin/messages/view/?id= links (notifications, search) open the same screen.
 */
export function MessagesView() {
  const openId = useSearchParams().get("id") ?? "";
  const { data, setData, error, loading, reload } = useAsync(listMessages, [], "messages");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | MessageStatus>("all");
  const messages = data ?? [];
  const fresh = messages.filter((m) => m.status === "new").length;
  const needle = q.trim().toLowerCase();
  const rows = messages
    .filter((m) => status === "all" || m.status === status)
    .filter((m) => !needle || [m.name, m.email, m.subject, m.body].some((v) => v.toLowerCase().includes(needle)));

  // A reply, forward or "handled" on the open message updates its row too.
  const changed = (updated: FirmMessage) => setData((list) => list && list.map((m) => (m.id === updated.id ? updated : m)));

  return (
    <div>
      <div className={cn(openId && "hidden lg:block")}>
        <PageHeader
          title="Messages"
          chip={data && <CountChip tone="blue">{fresh} new</CountChip>}
          meta="From “Message the firm” on the website. New messages go to the Lagos office."
        />
      </div>

      <div className="mt-4 lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-4">
        {/* The list */}
        <section aria-label="Messages" className={cn("overflow-hidden rounded-2xl border border-[#eceef2] bg-white", openId && "hidden lg:block")}>
          <div className="space-y-3 border-b border-[#f0f2f5] p-4">
            <SearchBox value={q} onChange={setQ} placeholder="Search messages" />
            <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={status === f.value}
                  onClick={() => setStatus(f.value)}
                  className={cn(
                    "h-8 rounded-full px-2.5 text-[13px] font-medium transition-colors",
                    status === f.value ? "bg-cobalt text-white" : "bg-[#f2f4f7] text-[#475467] hover:bg-[#e4e7ec] hover:text-ink",
                  )}
                >
                  {f.label}
                  {f.value === "new" && fresh > 0 && <span className="ml-1 opacity-80">{fresh}</span>}
                </button>
              ))}
            </div>
          </div>

          <LoadState loading={loading} error={error} onRetry={reload} label="messages" />
          {data && (
            <ul className="divide-y divide-[#f0f2f5] lg:max-h-[calc(100dvh-280px)] lg:overflow-y-auto">
              {rows.map((m) => {
                const open = m.id === openId;
                const unread = m.status === "new";
                return (
                  <li key={m.id}>
                    <Link
                      href={openHref(m)}
                      scroll={false}
                      aria-current={open ? "true" : undefined}
                      className={cn(
                        "relative flex gap-3 p-4 transition-colors",
                        open ? "bg-cobalt-25" : "hover:bg-[#f9fafb]",
                      )}
                    >
                      {open && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-cobalt" />}
                      <Avatar name={m.name} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className={cn("truncate text-[14.5px]", unread ? "font-semibold" : "font-medium")}>{m.name}</span>
                          <span className="shrink-0 text-xs text-stone">{fmtReceived(m.receivedAt)}</span>
                        </span>
                        <span className={cn("mt-0.5 block truncate text-[14px]", unread ? "font-semibold text-ink" : "text-[#344054]")}>{m.subject}</span>
                        <span className="mt-0.5 block truncate text-[13px] text-stone">{m.body}</span>
                        <span className="mt-2 flex items-center gap-2 text-xs text-stone">
                          {unread ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-cobalt">
                              <span aria-hidden className="size-2 rounded-full bg-cobalt" /> New
                            </span>
                          ) : (
                            <Pill status={m.status} />
                          )}
                          <span>{m.office} office</span>
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
              {!rows.length && <li className="p-8 text-center text-sm text-stone">{messages.length ? "No messages match." : "No messages yet."}</li>}
            </ul>
          )}
        </section>

        {/* The open message */}
        <section aria-label="Open message" className={cn("min-w-0 lg:sticky lg:top-[84px]", !openId && "hidden lg:block")}>
          {openId ? (
            <Reader key={openId} id={openId} onChange={changed} />
          ) : (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4e7ec] bg-white p-4 text-center">
              <span className="flex size-12 items-center justify-center rounded-xl bg-cobalt-50 text-cobalt">
                <Inbox className="size-[22px]" strokeWidth={1.7} aria-hidden />
              </span>
              <p className="mt-3 text-[15px] font-medium">Choose a message to read it</p>
              <p className="mt-1 text-sm text-stone">{fresh ? `${fresh} new message${fresh === 1 ? "" : "s"} waiting.` : "You're all caught up."}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/** The /admin/messages/view/?id= route, kept so older links still work. */
export const MessageDetail = MessagesView;

/** One message, with Reply, Forward to another office, and Mark as handled. */
function Reader({ id, onChange }: { id: string; onChange: (m: FirmMessage) => void }) {
  const { data: message, setData, error, loading, reload } = useAsync(() => getMessage(id), [id]);
  useTrailTitle(message?.subject);
  const [dialog, setDialog] = useState<"reply" | "forward" | null>(null);
  const [busy, setBusy] = useState(false);
  // Kept here so closing the reply box by accident doesn't lose what was typed.
  const [reply, setReply] = useState<string | null>(null);
  const [toast, showToast] = useToast();

  async function apply(change: MessageChange, done: string) {
    setBusy(true);
    try {
      const updated = await updateMessage(id, change);
      setData(updated);
      onChange(updated);
      setDialog(null);
      if (change.type === "reply") setReply(null);
      showToast(done);
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link href="/admin/messages/" scroll={false} className="inline-flex items-center gap-1 text-sm text-stone hover:text-ink lg:hidden">
      <ChevronLeft className="size-4" aria-hidden /> All messages
    </Link>
  );

  if (!message) {
    return (
      <div className="rounded-2xl border border-[#eceef2] bg-white p-4">
        {back}
        <LoadState loading={loading} error={error} onRetry={reload} label="the message" />
        {!loading && !error && <p className="py-6 text-center text-sm text-stone">That message wasn&apos;t found. It may have been removed.</p>}
      </div>
    );
  }

  const first = message.name.split(" ")[0];
  const history = [
    ...message.replies.map((r) => ({ at: r.at, reply: r, forward: null })),
    ...message.forwards.map((f) => ({ at: f.at, reply: null, forward: f })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  return (
    <article className="overflow-hidden rounded-2xl border border-[#eceef2] bg-white">
      <header className="border-b border-[#f0f2f5] p-4">
        {back}
        <div className="flex items-start justify-between gap-4 max-lg:mt-3">
          <h2 className="min-w-0 text-[22px] font-semibold leading-tight tracking-[-0.01em]">{message.subject}</h2>
          <span className="mt-1 shrink-0">
            <Pill status={message.status} />
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <Avatar name={message.name} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold">{message.name}</p>
            <p className="flex flex-wrap gap-x-4 gap-y-0.5 break-all text-sm text-stone">
              <a href={`mailto:${message.email}`} className="inline-flex items-center gap-1.5 hover:text-cobalt">
                <Mail className="size-3.5" aria-hidden /> {message.email}
              </a>
              {message.phone && (
                <a href={`tel:${message.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 hover:text-cobalt">
                  <Phone className="size-3.5" aria-hidden /> {message.phone}
                </a>
              )}
            </p>
          </div>
          <div className="flex w-full gap-1.5 text-sm text-stone sm:block sm:w-auto sm:text-right">
            <p>{fmtReceived(message.receivedAt)}</p>
            <p>
              <span aria-hidden className="sm:hidden">· </span>
              {message.office} office
            </p>
          </div>
        </div>
      </header>

      <div className="p-4">
        <p className="whitespace-pre-line text-[16px] leading-7">{message.body}</p>
        <p className="mt-4 text-xs text-[#98a2b3]">
          Sent from spaajibade.com{message.source}
          {message.reference && ` · Ref. ${message.reference}`}
        </p>
      </div>

      {history.length > 0 && (
        <div className="border-t border-[#f0f2f5] p-4">
          <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[#98a2b3]">What&apos;s happened</h3>
          <ol className="mt-3 space-y-3">
            {history.map(({ at, reply: r, forward: f }, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#f2f4f7] text-[#475467]">
                  {r ? <CornerUpLeft className="size-3.5" /> : <Forward className="size-3.5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap justify-between gap-x-4 text-sm">
                    <span className="font-medium">{r ? `${r.by} replied` : `${f!.by} forwarded it to the ${f!.office} office`}</span>
                    <span className="text-stone">{fmtReceived(at)}</span>
                  </p>
                  {r && <p className="mt-1.5 whitespace-pre-line rounded-xl bg-[#f9fafb] p-3 text-[15px] leading-6">{r.text}</p>}
                  {f?.note && <p className="mt-1.5 rounded-xl bg-[#f9fafb] p-3 text-[15px] leading-6 text-[#344054]">{f.note}</p>}
                  {f?.toldSender && <p className="mt-1 text-xs text-stone">{first} was told which office has it.</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      <footer className="flex flex-wrap items-center gap-2 border-t border-[#f0f2f5] bg-[#fafbfc] p-4">
        <Button variant="primary" disabled={busy} onClick={() => setDialog("reply")}>
          <CornerUpLeft className="size-4" aria-hidden /> Reply to {first}
        </Button>
        <Button disabled={busy} onClick={() => setDialog("forward")}>
          <Forward className="size-4" aria-hidden /> Forward
        </Button>
        {message.status === "handled" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => apply({ type: "reopen" }, "Moved back to New.")}
            className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-stone hover:text-ink"
          >
            <RotateCcw className="size-4" aria-hidden /> Reopen
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => apply({ type: "handled" }, "Marked as handled.")}
            className="ml-auto inline-flex items-center gap-1.5 text-sm font-medium text-stone hover:text-success"
          >
            <CheckCircle2 className="size-4" aria-hidden /> Mark as handled
          </button>
        )}
      </footer>

      {dialog === "reply" && <ReplyDialog message={message} text={reply} onText={setReply} busy={busy} onClose={() => setDialog(null)} onSend={(text) => apply({ type: "reply", text }, `Reply sent to ${message.email}.`)} />}
      {dialog === "forward" && <ForwardDialog message={message} busy={busy} onClose={() => setDialog(null)} onSend={(forward) => apply({ type: "forward", ...forward }, `Forwarded to the ${forward.office} office.`)} />}
      {toast}
    </article>
  );
}

function ReplyDialog({
  message,
  text: typed,
  onText,
  busy,
  onClose,
  onSend,
}: {
  message: FirmMessage;
  text: string | null;
  onText: (text: string) => void;
  busy: boolean;
  onClose: () => void;
  onSend: (text: string) => void;
}) {
  const start = `Dear ${message.name.split(" ")[0]},\n\nThank you for writing to SPA Ajibade & Co.\n\n`;
  const text = typed ?? start;
  return (
    <Dialog
      title={`Reply to ${message.name}`}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy || text.trim() === start.trim() || !text.trim()} onClick={() => onSend(text.trim())}>
            Send reply
          </Button>
        </>
      }
    >
      <p className="text-sm text-stone">Sent to {message.email} from the {message.office} office&apos;s address, and kept here with the message.</p>
      <textarea autoFocus onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)} value={text} onChange={(e) => onText(e.target.value)} maxLength={10000} rows={8} className="mt-3 w-full rounded-lg border border-[#d0d5dd] p-3 text-[15px] leading-6 outline-none focus:border-cobalt/50" />
    </Dialog>
  );
}

function ForwardDialog({ message, busy, onClose, onSend }: { message: FirmMessage; busy: boolean; onClose: () => void; onSend: (forward: { office: Office; note: string; tellSender: boolean }) => void }) {
  const [note, setNote] = useState("");
  const [tellSender, setTellSender] = useState(false);
  const [office, setOffice] = useState<Office>(OFFICES.find((o) => o !== message.office) ?? "Abuja");
  return (
    <Dialog
      title="Forward to another office"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={busy} onClick={() => onSend({ office, note, tellSender })}>
            Forward
          </Button>
        </>
      }
    >
      <div className="space-y-2">
        {OFFICES.map((o) => (
          <label key={o} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 hover:border-ink/40", office === o ? "border-ink" : "border-[#d0d5dd]")}>
            <input type="radio" name="office" checked={office === o} onChange={() => setOffice(o)} />
            <span className="font-medium">{o}</span>
            {o === message.office && <span className="ml-auto text-sm text-stone">Current</span>}
          </label>
        ))}
      </div>
      <Field label="Note for the office" hint="Only the firm sees this.">
        <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
      </Field>
      <div className="mt-3 rounded-xl border border-[#e4e7ec]">
        <CheckRow label={`Tell ${message.name.split(" ")[0]} which office has their message`} checked={tellSender} onChange={setTellSender} />
      </div>
    </Dialog>
  );
}
