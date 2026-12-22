"use client";

import { useTrailTitle } from "@/components/admin/trail";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, CornerUpLeft, Forward, Mail, Phone, RotateCcw } from "lucide-react";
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
  Chips,
  CountChip,
  CheckRow,
  Dialog,
  EmptyRow,
  Field,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  StatusPill,
  Table,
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
const messageHref = (m: FirmMessage) => `/admin/messages/view/?id=${encodeURIComponent(m.id)}`;

/** Inbox › Messages: what people send through "Message the firm". */
export function MessagesView() {
  const { data, error, loading, reload } = useAsync(listMessages, [], "messages");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | MessageStatus>("all");
  const messages = data ?? [];
  const fresh = messages.filter((m) => m.status === "new").length;
  const needle = q.trim().toLowerCase();
  const rows = messages
    .filter((m) => status === "all" || m.status === status)
    .filter((m) => !needle || [m.name, m.email, m.subject, m.body].some((v) => v.toLowerCase().includes(needle)));

  return (
    <div>
      <PageHeader title="Messages" chip={data && <CountChip tone="blue">{fresh} new</CountChip>} meta="From “Message the firm” in the FAQs" />
      <div className="mt-4">
        <SearchBox value={q} onChange={setQ} placeholder="Search by name, email or message" />
      </div>
      <div className="mt-4">
        <Chips
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "All" },
            { value: "new", label: `New (${fresh})` },
            { value: "replied", label: "Replied" },
            { value: "forwarded", label: "Forwarded" },
            { value: "handled", label: "Handled" },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="messages" />
      {data && (
        <div className="mt-4">
          <Table head={["From", "Message", "Office", "Received", "Status"]}>
            {rows.map((m) => (
              <RowLink
                key={m.id}
                href={messageHref(m)}
                cells={[
                  m.name,
                  <span key="m" className="block max-w-[320px]">
                    <span className="font-semibold">{m.subject}</span>{" "}
                    <span className="text-stone">{m.body}</span>
                  </span>,
                  <span key="o" className="text-stone">{m.office}</span>,
                  <span key="r" className="whitespace-nowrap text-stone">{fmtReceived(m.receivedAt)}</span>,
                  <Pill key="s" status={m.status} />,
                ]}
              />
            ))}
            {!rows.length && <EmptyRow colSpan={5}>No messages match.</EmptyRow>}
          </Table>
        </div>
      )}
      <p className="mt-4 text-center text-sm text-stone">Messages go to the Lagos office by default. Forward one to Abuja or Ibadan when it belongs there.</p>
    </div>
  );
}

/** One message, with Reply, Forward to another office, and Mark handled. */
export function MessageDetail() {
  const id = useSearchParams().get("id") ?? "";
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
      setData(await updateMessage(id, change));
      setDialog(null);
      if (change.type === "reply") setReply(null);
      showToast(done);
    } catch (err) {
      showToast(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  if (!message) {
    return (
      <div>
        <LoadState loading={loading} error={error} onRetry={reload} label="the message" />
        {!loading && !error && <p className="mt-6 text-sm text-stone">That message wasn&apos;t found.</p>}
      </div>
    );
  }

  const first = message.name.split(" ")[0];
  return (
    <div>
      <article className="overflow-hidden rounded-2xl border border-[#eceef2] bg-white">
        <header className="px-4 py-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-stone">
            <Pill status={message.status} />
            <span>{message.office} office</span>
            <span className="ml-auto">{fmtReceived(message.receivedAt)}</span>
          </div>
          <h1 className="mt-3 text-[24px] font-semibold leading-tight tracking-[-0.01em]">{message.subject}</h1>
          <div className="mt-5 flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-cobalt-50 text-sm font-semibold text-cobalt">
              {initialsOf(message.name)}
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">{message.name}</p>
              <p className="flex flex-wrap gap-x-3 text-sm text-stone">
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
          </div>
        </header>

        <div className="border-t border-[#f0f2f5] px-4 py-5">
          <p className="whitespace-pre-line text-[16px] leading-7">{message.body}</p>
          <p className="mt-5 text-xs text-[#98a2b3]">
            Sent from spaajibade.com{message.source}
            {message.reference && ` · ${message.reference}`}
          </p>
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-[#f0f2f5] bg-[#fafbfc] px-4 py-4">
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
      </article>

      {(message.replies.length > 0 || message.forwards.length > 0) && (
        <ol className="mt-6 space-y-3 border-l-2 border-[#eceef2] pl-5">
          {[
            ...message.replies.map((r) => ({ at: r.at, reply: r, forward: null })),
            ...message.forwards.map((f) => ({ at: f.at, reply: null, forward: f })),
          ]
            .sort((a, b) => a.at.localeCompare(b.at))
            .map(({ at, reply: r, forward: f }, i) => (
              <li key={i} className="rounded-2xl border border-[#eceef2] bg-white px-4 py-4">
                <div className="flex justify-between gap-4 text-sm">
                  <span className="font-semibold">
                    {r ? `${r.by} replied` : `${f!.by} forwarded it to the ${f!.office} office`}
                  </span>
                  <span className="shrink-0 text-stone">{fmtReceived(at)}</span>
                </div>
                {r && <p className="mt-2 whitespace-pre-line text-[15px] leading-6">{r.text}</p>}
                {f?.note && <p className="mt-2 text-[15px] text-stone">“{f.note}”</p>}
                {f?.toldSender && <p className="mt-1 text-xs text-stone">{first} was told.</p>}
              </li>
            ))}
        </ol>
      )}

      {dialog === "reply" && <ReplyDialog message={message} text={reply} onText={setReply} busy={busy} onClose={() => setDialog(null)} onSend={(text) => apply({ type: "reply", text }, `Reply sent to ${message.email}.`)} />}
      {dialog === "forward" && <ForwardDialog message={message} busy={busy} onClose={() => setDialog(null)} onSend={(forward) => apply({ type: "forward", ...forward }, `Forwarded to the ${forward.office} office.`)} />}
      {toast}
    </div>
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
