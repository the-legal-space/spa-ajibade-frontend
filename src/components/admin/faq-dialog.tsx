"use client";

import { useState } from "react";
import { SHOWN_FAQ_PLACES, saveFaq, type Faq, type FaqPlace } from "@/lib/admin/content";
import { AI_ASSISTANT } from "@/lib/admin/features";
import { Button, Card, CheckRow, ConfirmPublish, Dialog, errorText, textareaClass } from "@/components/admin/ui";

/**
 * Add or edit a FAQ. Used from Shared blocks › FAQs, from an AI chat ("Turn into FAQ") and from the
 * Unanswered questions queue ("Answer as FAQ"). Publishing asks for a confirm, as in the design.
 */
export function FaqDialog({
  faq,
  from,
  similar,
  answersUnanswered,
  onClose,
  onSaved,
}: {
  faq?: Partial<Faq>;
  /** Small label above the title, e.g. "From an AI chat". */
  from?: string;
  /** Other visitor questions this FAQ also answers. */
  similar?: string;
  /** The unanswered-queue entry this FAQ settles, removed on publish. */
  answersUnanswered?: string;
  onClose: () => void;
  onSaved: (f: Faq) => void;
}) {
  const [question, setQuestion] = useState(faq?.question ?? "");
  const [answer, setAnswer] = useState(faq?.answer ?? "");
  const [places, setPlaces] = useState<FaqPlace[]>(faq?.shownOn ?? ["Home", "Discuss a Mandate"]);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valid = question.trim().length > 5 && answer.trim().length > 5;

  async function publish() {
    setBusy(true);
    try {
      onSaved(await saveFaq({ id: faq?.id, question: question.trim(), answer: answer.trim(), shownOn: places }, { answersUnanswered }));
    } catch (err) {
      setError(errorText(err));
      setConfirm(false);
      setBusy(false);
    }
  }

  if (confirm) {
    return (
      <ConfirmPublish
        title={faq?.id ? "Publish the change?" : "Publish the new FAQ?"}
        text={AI_ASSISTANT ? "It shows on the site straight away, and SPAACO AI starts using it." : "It shows on the site straight away."}
        changes={[
          ["FAQ", question],
          ["Shown on", places.length ? places.join(", ") : AI_ASSISTANT ? "No pages (SPAACO AI can still use it)" : "No pages"],
          ...(answersUnanswered ? ([["Unanswered", "Comes off the Unanswered questions queue"]] as [string, string][]) : []),
        ]}
        busy={busy}
        action="Publish now"
        onClose={() => setConfirm(false)}
        onConfirm={publish}
      />
    );
  }

  return (
    <Dialog
      title={faq?.id ? "Edit FAQ" : "New FAQ"}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={!valid} onClick={() => setConfirm(true)}>
            {faq?.id ? "Save FAQ" : "Add FAQ"}
          </Button>
        </>
      }
    >
      {from && <p className="-mt-3 mb-3 text-xs text-stone">{from}</p>}
      <label className="block text-sm font-medium" htmlFor="faq-q">
        Question
      </label>
      <input id="faq-q" value={question} onChange={(e) => setQuestion(e.target.value)} className="mt-1.5 h-11 w-full rounded-lg border border-[#d0d5dd] px-3 text-[15px] outline-none focus:border-cobalt/50" />
      {similar && (
        <p className="mt-1.5 text-xs text-stone">
          <span className="font-medium text-ink">Also matches </span>
          {similar}
        </p>
      )}
      <label className="mt-4 block text-sm font-medium" htmlFor="faq-a">
        Answer
      </label>
      <textarea id="faq-a" value={answer} onChange={(e) => setAnswer(e.target.value)} rows={4} className={`mt-1.5 ${textareaClass}`} placeholder="The firm's answer, in plain words" />
      {AI_ASSISTANT && <p className="mt-1 text-xs text-stone">SPAACO AI will use this answer word for word.</p>}
      <Card title="Show it in" className="mt-4" note={`FAQs are a shared block, so one answer can show in several places. Unticked pages won't show it${AI_ASSISTANT ? "; SPAACO AI can use it everywhere" : ""}.`}>
        {SHOWN_FAQ_PLACES.map((p) => (
          <CheckRow key={p} label={p} checked={places.includes(p)} onChange={(on) => setPlaces(on ? [...places, p] : places.filter((x) => x !== p))} />
        ))}
      </Card>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}
