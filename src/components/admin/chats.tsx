"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Flag, SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { dismissUnanswered, getChat, listChats, markChatReviewed, type Chat, type Unanswered } from "@/lib/admin/content";
import { FaqDialog } from "@/components/admin/faq-dialog";
import {
  BackLink,
  Button,
  Chips,
  EmptyRow,
  InfoCard,
  LoadState,
  PageHeader,
  RowLink,
  SearchBox,
  Segmented,
  StatusPill,
  Table,
  errorText,
  fmtReceived,
  useAsync,
  useToast,
} from "@/components/admin/ui";

const chatHref = (c: Chat) => `/admin/chats/view/?id=${encodeURIComponent(c.id)}`;
const ResultPill = ({ c }: { c: Chat }) =>
  c.result === "unanswered" ? (
    <StatusPill tone="amber">
      <Flag className="size-3" aria-hidden /> Couldn&apos;t answer
    </StatusPill>
  ) : (
    <StatusPill tone="dot">Answered</StatusPill>
  );

/** Inbox › AI chats: every "Chat with us" conversation, and the questions SPAACO AI couldn't answer. */
export function ChatsView() {
  const { data, setData, error, loading, reload } = useAsync(listChats, [], "chats");
  const [tab, setTab] = useState<"all" | "unanswered">("all");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "unanswered" | "handed" | "week">("all");
  const [answering, setAnswering] = useState<Unanswered | null>(null);
  const [toast, showToast] = useToast();
  const chats = data?.chats ?? [];
  const queue = data?.unanswered ?? [];
  const weekAgo = Date.now() - 7 * 86_400_000;
  const needle = q.trim().toLowerCase();
  const rows = chats
    .filter((c) => filter === "all" || (filter === "unanswered" ? c.result === "unanswered" : filter === "handed" ? c.handedOver : +new Date(c.at) > weekAgo))
    .filter((c) => !needle || c.turns.some((t) => t.text.toLowerCase().includes(needle)));

  async function dismiss(u: Unanswered) {
    try {
      const left = await dismissUnanswered(u.id);
      setData({ chats, unanswered: left });
      showToast(`Dismissed “${u.topic}”.`);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="AI chats"
        chip={data && <span className="rounded bg-[#fdf1dc] px-2 py-0.5 text-xs font-medium text-[#8a5a00]">{queue.length} unanswered</span>}
        meta="SPAACO AI · “Chat with us” on every page"
        actions={
          <Link href="/admin/blocks/assistant/" className="inline-flex h-10 items-center gap-2 rounded-lg border border-black/15 bg-white px-4 text-[15px] font-medium hover:bg-black/[0.03]">
            <SlidersHorizontal className="size-4" aria-hidden /> Assistant settings
          </Link>
        }
      />
      <div className="mt-6">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "all", label: `All chats${data ? ` (${chats.length})` : ""}` },
            { value: "unanswered", label: `Unanswered questions${data ? ` (${queue.length})` : ""}` },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="chats" />

      {data && tab === "all" && (
        <>
          <div className="mt-5">
            <SearchBox value={q} onChange={setQ} placeholder="Search chats" />
          </div>
          <div className="mt-4">
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "All" },
                { value: "unanswered", label: `Couldn't answer (${chats.filter((c) => c.result === "unanswered").length})` },
                { value: "handed", label: "Handed to Discuss a Mandate" },
                { value: "week", label: "This week" },
              ]}
            />
          </div>
          <div className="mt-4">
            <Table head={["First question", "Started on", "Msgs", "When", "Result"]}>
              {rows.map((c) => (
                <RowLink
                  key={c.id}
                  href={chatHref(c)}
                  cells={[
                    <>
                      {c.firstQuestion}
                      <span className="block text-sm font-normal text-stone">Visitor · {c.turns.length} messages</span>
                    </>,
                    <span key="s" className="block max-w-[140px] truncate text-stone">{c.startedOn}</span>,
                    <span key="m" className="text-stone">{c.turns.length}</span>,
                    <span key="w" className="whitespace-nowrap text-stone">{fmtReceived(c.at)}</span>,
                    <ResultPill key="r" c={c} />,
                  ]}
                />
              ))}
              {!rows.length && <EmptyRow colSpan={5}>No chats match.</EmptyRow>}
            </Table>
          </div>
          <p className="mt-4 text-center text-sm text-stone">Visitors are anonymous unless they leave their details. Chats are kept for 90 days.</p>
        </>
      )}

      {data && tab === "unanswered" && (
        <div className="mt-5">
          <Table head={["Question", "Asked", "Last asked", ""]}>
            {queue.map((u) => (
              <tr key={u.id} className="border-b border-black/[0.06] last:border-0">
                <td className="py-4 pl-5 pr-4">
                  <span className="font-medium">{u.topic}</span>
                  <span className="block text-sm text-stone">
                    “{u.example}”{u.similar ? ` and ${u.similar} similar` : ""}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">Asked {u.asked}×</td>
                <td className="whitespace-nowrap px-4 py-4 text-stone">{fmtReceived(u.lastAsked)}</td>
                <td className="px-4 py-4">
                  <div className="flex justify-end gap-2">
                    <Button className="h-8 px-3 text-sm" onClick={() => dismiss(u)}>
                      Dismiss
                    </Button>
                    <Button variant="primary" className="h-8 px-3 text-sm" onClick={() => setAnswering(u)}>
                      Answer as FAQ
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {!queue.length && <EmptyRow colSpan={4}>Nothing waiting. SPAACO AI answered everything it was asked.</EmptyRow>}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">
            Similar questions are grouped. Answering one as a FAQ teaches SPAACO AI the answer and adds it to the FAQ block you choose.
          </p>
        </div>
      )}
      <p className="mt-2 text-center text-sm text-stone">SPAACO AI answers only from your FAQs. When it can&apos;t, it offers Discuss a Mandate and the question lands in Unanswered questions.</p>

      {answering && (
        <FaqDialog
          from="From the Unanswered questions queue"
          faq={{ question: answering.example }}
          similar={answering.similar ? `${answering.similar} similar questions` : undefined}
          answersUnanswered={answering.id}
          onClose={() => setAnswering(null)}
          onSaved={() => {
            setData({ chats, unanswered: queue.filter((x) => x.id !== answering.id) });
            setAnswering(null);
            setTab("unanswered");
            showToast("FAQ added. SPAACO AI will answer this from now on.");
          }}
        />
      )}
      {toast}
    </div>
  );
}

/** One chat transcript, with "Mark reviewed" and "Turn into FAQ". */
export function ChatDetail() {
  const id = useSearchParams().get("id") ?? "";
  const { data: chat, setData, error, loading, reload } = useAsync(() => getChat(id), [id]);
  const [faq, setFaq] = useState(false);
  const [toast, showToast] = useToast();

  if (!chat) {
    return (
      <div>
        <BackLink href="/admin/chats/">AI chats</BackLink>
        <LoadState loading={loading} error={error} onRetry={reload} label="the chat" />
        {!loading && !error && <p className="mt-6 text-sm text-stone">That chat wasn&apos;t found. Chats are kept for 90 days.</p>}
      </div>
    );
  }
  const unanswered = chat.turns.filter((t) => t.unanswered).length;
  const firstUnanswered = chat.turns.findIndex((t) => t.unanswered);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-4">
        <BackLink href="/admin/chats/">AI chats</BackLink>
        <div className="flex gap-2">
          <Button
            disabled={chat.reviewed}
            className="border-transparent bg-black/[0.05]"
            onClick={async () => {
              try {
                setData(await markChatReviewed(chat.id));
                showToast("Marked as reviewed.");
              } catch (err) {
                showToast(errorText(err));
              }
            }}
          >
            {chat.reviewed ? "Reviewed" : "Mark reviewed"}
          </Button>
          <Button variant="primary" onClick={() => setFaq(true)}>
            Turn into FAQ
          </Button>
        </div>
      </div>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div>
          <p className="text-sm text-stone">
            {fmtReceived(chat.at)} · started on {chat.startedOn} · {chat.turns.length} messages
          </p>
          <h1 className="mt-2 text-[28px] font-semibold leading-tight">{chat.firstQuestion}</h1>
          <ol className="mt-6 space-y-3">
            {chat.turns.map((t, i) => (
              <li key={i} className={cn("flex", t.from === "visitor" && "justify-end")}>
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-4 py-3 text-[15px] leading-6",
                    t.from === "visitor" && "bg-ink text-white",
                    t.from === "ai" && !t.unanswered && "border border-black/10 bg-white",
                    t.unanswered && "border border-[#c9a24a] bg-[#fdf1dc]",
                  )}
                >
                  {t.text}
                  {t.unanswered && (
                    <span className="mt-1 flex items-center gap-1 text-xs text-[#8a5a00]">
                      <Flag className="size-3" aria-hidden /> Couldn&apos;t answer{i === firstUnanswered && chat.handedOver ? " · offered Discuss a Mandate" : ""}
                    </span>
                  )}
                  {t.source && <span className="mt-1 block text-xs text-stone">{t.source}</span>}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-6">
          <InfoCard
            title="Result"
            rows={[
              ["Couldn't answer", unanswered ? `${unanswered} ${unanswered === 1 ? "question" : "questions"}` : "None"],
              ["Handed over", chat.handedOver ? "Offered Discuss a Mandate · not booked" : "No"],
            ]}
          />
          <InfoCard title="Visitor" rows={[["Anonymous", chat.visitor]]} />
        </div>
      </div>
      {faq && (
        <FaqDialog
          from="From an AI chat"
          faq={{ question: chat.turns.find((t) => t.from === "visitor")?.text.replace(/^hello,?\s*/i, "").replace(/^./, (c) => c.toUpperCase()) ?? chat.firstQuestion }}
          similar={unanswered > 1 ? `${unanswered - 1} more questions in this chat` : undefined}
          onClose={() => setFaq(false)}
          onSaved={() => {
            setFaq(false);
            showToast("FAQ added. SPAACO AI will answer this from now on.");
          }}
        />
      )}
      {toast}
    </div>
  );
}
