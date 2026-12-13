"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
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
  BackLink,
  Button,
  Chips,
  CountChip,
  CheckRow,
  Dialog,
  EmptyRow,
  Field,
  InfoCard,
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
      <div className="mt-7">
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
        <BackLink href="/admin/messages/">Messages</BackLink>
        <LoadState loading={loading} error={error} onRetry={reload} label="the message" />
        {!loading && !error && <p className="mt-6 text-sm text-stone">That message wasn&apos;t found.</p>}
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
        <BackLink href="/admin/messages/">Messages</BackLink>
        <div className="flex flex-wrap gap-2">
          {message.status === "handled" ? (
            <Button disabled={busy} onClick={() => apply({ type: "reopen" }, "Moved back to New.")} className="border-transparent bg-black/[0.05]">
              Reopen
            </Button>
          ) : (
            <Button disabled={busy} onClick={() => apply({ type: "handled" }, "Marked as handled.")} className="border-transparent bg-black/[0.05]">
              Mark handled
            </Button>
          )}
          <Button disabled={busy} onClick={() => setDialog("forward")}>
            Forward
          </Button>
          <Button variant="primary" disabled={busy} onClick={() => setDialog("reply")}>
            Reply
          </Button>
        </div>
      </div>
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="text-sm text-stone">From “Message the firm” · {message.office} office</p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight">{message.subject}</h1>
          <article className="mt-5 rounded-xl border border-black/10 bg-white p-4">
            <div className="flex justify-between gap-4 text-sm">
              <span className="font-semibold">{message.name}</span>
              <span className="text-stone">{fmtReceived(message.receivedAt)}</span>
            </div>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-6">{message.body}</p>
            <p className="mt-2 text-xs text-stone">Sent from {message.source}</p>
          </article>
          {message.replies.map((r, i) => (
            <article key={i} className="ml-6 mt-3 rounded-xl border border-black/10 bg-[#f3f2ee] p-4">
              <div className="flex justify-between gap-4 text-sm">
                <span className="font-semibold">Reply from {r.by}</span>
                <span className="text-stone">{fmtReceived(r.at)}</span>
              </div>
              <p className="mt-2 whitespace-pre-line text-[15px] leading-6">{r.text}</p>
            </article>
          ))}
          {message.forwards.map((f, i) => (
            <div key={i} className="ml-6 mt-3 rounded-xl border border-dashed border-black/15 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <span>
                  {f.by} forwarded this to the <b className="font-semibold">{f.office}</b> office
                </span>
                <span className="shrink-0 text-stone">{fmtReceived(f.at)}</span>
              </div>
              {f.note && <p className="mt-1 text-stone">“{f.note}”</p>}
              {f.toldSender && <p className="mt-1 text-xs text-stone">The sender was told.</p>}
            </div>
          ))}
        </div>
        <div className="space-y-6">
          <InfoCard
            title="Sender"
            rows={[
              ["Name", message.name],
              ["Email", <a key="e" href={`mailto:${message.email}`} className="hover:underline">{message.email}</a>],
              ["Phone", message.phone ? <a key="p" href={`tel:${message.phone.replace(/\s/g, "")}`} className="hover:underline">{message.phone}</a> : "None given"],
            ]}
          />
          <InfoCard
            title="Status"
            rows={[
              ["Status", <Pill key="s" status={message.status} />],
              ["Office", message.office],
              ...(message.reference ? ([["Reference", message.reference]] as [string, string][]) : []),
            ]}
          />
        </div>
      </div>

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
      <textarea autoFocus onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)} value={text} onChange={(e) => onText(e.target.value)} maxLength={10000} rows={8} className="mt-3 w-full rounded-lg border border-black/15 p-3 text-[15px] leading-6 outline-none focus:border-ink" />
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
          <label key={o} className={cn("flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 hover:border-ink/40", office === o ? "border-ink" : "border-black/15")}>
            <input type="radio" name="office" checked={office === o} onChange={() => setOffice(o)} />
            <span className="font-medium">{o}</span>
            {o === message.office && <span className="ml-auto text-sm text-stone">Current</span>}
          </label>
        ))}
      </div>
      <Field label="Note for the office" hint="Only the firm sees this.">
        <textarea rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
      </Field>
      <div className="mt-3 rounded-xl border border-black/10">
        <CheckRow label={`Tell ${message.name.split(" ")[0]} which office has their message`} checked={tellSender} onChange={setTellSender} />
      </div>
    </Dialog>
  );
}
