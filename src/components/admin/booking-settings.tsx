"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { OFFICES, type Booking, type Office } from "@/lib/admin/data";
import {
  WEEKDAYS,
  addTimeOff,
  bookingsClashing,
  getBookingSettings,
  listPeopleToAdd,
  saveBookable,
  saveEmail,
  saveReminders,
  saveRules,
  type Bookable,
  type EmailTemplate,
  type MeetingRules,
  type Reminders,
  type TimeOff,
} from "@/lib/admin/content";
import { demoId } from "@/lib/admin/demo";
import { DESIGN_ONLY } from "@/lib/admin/features";
import { BlockHeader } from "@/components/admin/blocks";
import {
  Button,
  Card,
  CheckRow,
  ConfirmPublish,
  Dialog,
  Field,
  LoadState,
  Segmented,
  StatusPill,
  Table,
  ToggleRow,
  errorText,
  fmtDate,
  fmtDayTime,
  inputClass,
  textareaClass,
  useAsync,
  useToast,
} from "@/components/admin/ui";

type Tab = "form" | "lawyers" | "availability" | "rules" | "emails" | "reminders";

const hoursSummary = (l: Bookable) => {
  const on = l.hours.filter((h) => !h.off);
  const first = on[0];
  if (!first) return "No hours set";
  return `${on.map((h) => h.day.slice(0, 3)).join(", ")} · ${first.from}–${first.to}`;
};
const onLeave = (l: Bookable) => {
  const now = Date.now();
  return l.timeOff.find((t) => +new Date(t.to) + 86_400_000 > now);
};

/** Shared blocks › Discuss a Mandate booking: the form, who can be booked, their hours, meeting rules, emails and reminders. */
export function BookingSettings() {
  const { data, setData, error, loading, reload } = useAsync(getBookingSettings, []);
  const [tab, setTab] = useState<Tab>("availability");
  const [editing, setEditing] = useState<Bookable | "new" | null>(null);
  const [timeOff, setTimeOff] = useState<Bookable | null>(null);
  const [email, setEmail] = useState<EmailTemplate | null>(null);
  const [toast, showToast] = useToast();

  function showLawyer(saved: Bookable, msg: string) {
    if (!data) return;
    const known = data.lawyers.some((x) => x.id === saved.id);
    setData({ ...data, lawyers: known ? data.lawyers.map((x) => (x.id === saved.id ? saved : x)) : [...data.lawyers, saved] });
    setEditing(null);
    setTimeOff(null);
    showToast(msg);
  }

  async function saveLawyer(l: Bookable, msg: string) {
    try {
      showLawyer(await saveBookable(l), msg);
    } catch (err) {
      showToast(errorText(err));
    }
  }

  return (
    <div>
      <BlockHeader
        slug="booking"
        meta="spaajibade.com/discuss · 3 steps: Your Info, Select Staff, Book Time"
        actions={
          tab === "lawyers" ? (
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden /> Add lawyer
            </Button>
          ) : undefined
        }
      />
      <div className="mt-6 overflow-x-auto">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "form", label: "Form" },
            { value: "lawyers", label: "Bookable lawyers" },
            { value: "availability", label: "Availability" },
            { value: "rules", label: "Meeting rules" },
            { value: "emails", label: "Confirmation and emails" },
            { value: "reminders", label: "Reminders and links" },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="booking settings" />

      {data && tab === "form" && (
        <div className="mt-6 max-w-2xl space-y-6">
          <Card title="Steps">
            {data.form.steps.map((s, i) => (
              <div key={s} className="flex justify-between px-4 py-3 text-[15px]">
                <span>
                  {i + 1}. {s}
                </span>
              </div>
            ))}
          </Card>
          <Card title="Step 1 fields" note="These are fixed. Each booking shows them in Inbox › Bookings.">
            {data.form.fields.map((f) => (
              <div key={f.label} className="flex justify-between px-4 py-3 text-[15px]">
                <span>{f.label}</span>
                <span className="text-stone">{f.required ? "Required" : "Optional"}</span>
              </div>
            ))}
          </Card>
        </div>
      )}

      {data && (tab === "lawyers" || tab === "availability") && (
        <div className="mt-6">
          <Table head={["Lawyer", "Role and office", "Weekly hours", "Status"]}>
            {data.lawyers.map((l) => {
              const leave = onLeave(l);
              return (
                <tr key={l.id} className="border-b border-black/[0.06] last:border-0 hover:bg-black/[0.02]">
                  <td className="py-3.5 pl-5 pr-4">
                    <button type="button" onClick={() => setEditing(l)} className="flex items-center gap-3 text-left font-medium hover:underline">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card-blue text-xs text-white">
                        {l.name.replace(/^Dr\. /, "").split(" ").map((w) => w[0]).slice(0, 2).join("")}
                      </span>
                      {l.name}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-stone">
                    {l.role} · {l.office}
                  </td>
                  <td className="px-4 py-3.5 text-stone">{leave ? `On ${leave.type.toLowerCase()} ${new Date(leave.from).getDate()}–${new Date(leave.to).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : hoursSummary(l)}</td>
                  <td className="px-4 py-3.5">
                    {leave ? <StatusPill tone="amber">{leave.type}</StatusPill> : l.bookable ? <StatusPill tone="dot">Bookable</StatusPill> : <StatusPill tone="outline">Hidden</StatusPill>}
                  </td>
                  <td className="whitespace-nowrap pr-4 text-right">
                    {tab === "availability" && (
                      <button type="button" onClick={() => setTimeOff(l)} className="text-sm text-stone hover:text-ink">
                        Time off
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">Public holidays are blocked for everyone. Set each lawyer&apos;s hours and time off here.</p>
        </div>
      )}

      {data && tab === "rules" && (
        <RulesTab
          rules={data.rules}
          onSaved={(rules) => {
            setData({ ...data, rules });
            showToast(`Meetings are now ${rules.minutes} minutes. New bookings get the new slots.`);
          }}
        />
      )}

      {data && tab === "emails" && (
        <div className="mt-6 max-w-2xl">
          <Card title="Emails" note="Words in {brackets} are filled in for each booking.">
            {data.emails.map((e) => (
              <button key={e.id} type="button" onClick={() => setEmail(e)} className="flex w-full justify-between gap-4 px-4 py-3 text-left text-[15px] hover:bg-black/[0.02]">
                <span>{e.name}</span>
                <span className="truncate text-stone">{e.when}</span>
              </button>
            ))}
          </Card>
        </div>
      )}

      {data && tab === "reminders" && (
        <RemindersTab
          reminders={data.reminders}
          reminderEmail={data.emails.find((e) => e.name === "Client: reminder")}
          onSaved={(reminders) => {
            setData({ ...data, reminders });
            showToast("Reminders saved.");
          }}
        />
      )}

      {editing && (
        <LawyerDialog
          lawyer={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSave={(l) => saveLawyer(l, editing === "new" ? `${l.name} added to Select Staff.` : `${l.name}'s hours saved.`)}
        />
      )}
      {timeOff && <TimeOffDialog lawyer={timeOff} onClose={() => setTimeOff(null)} onSaved={showLawyer} />}
      {email && (
        <EmailDialog
          email={email}
          onClose={() => setEmail(null)}
          onSaved={(e) => {
            setData({ ...data!, emails: data!.emails.map((x) => (x.id === e.id ? e : x)) });
            setEmail(null);
            showToast(`“${e.name}” updated.`);
          }}
        />
      )}
      {toast}
    </div>
  );
}

function HoursEditor({ hours, onChange }: { hours: Bookable["hours"]; onChange: (h: Bookable["hours"]) => void }) {
  return (
    <Card title="Weekly hours">
      {hours.map((h, i) => (
        <div key={h.day} className="flex items-center gap-3 px-4 py-2.5 text-[15px]">
          <span className="w-24 font-medium">{h.day}</span>
          {h.off ? (
            <span className="flex-1 text-stone">Off</span>
          ) : (
            <span className="flex flex-1 items-center gap-2">
              <input type="time" value={h.from} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} className="bg-transparent outline-none" aria-label={`${h.day} from`} />
              –
              <input type="time" value={h.to} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} className="bg-transparent outline-none" aria-label={`${h.day} to`} />
            </span>
          )}
          <button type="button" onClick={() => onChange(hours.map((x, j) => (j === i ? { ...x, off: !x.off } : x)))} className="text-sm text-stone hover:text-ink">
            {h.off ? "Set hours" : "Day off"}
          </button>
        </div>
      ))}
    </Card>
  );
}

function LawyerDialog({ lawyer, onClose, onSave }: { lawyer?: Bookable; onClose: () => void; onSave: (l: Bookable) => void }) {
  const [l, setL] = useState<Bookable>(
    lawyer ?? {
      id: demoId(),
      name: "",
      role: "Partner",
      office: "Lagos",
      hours: WEEKDAYS.map((day) => ({ day, from: "10:00", to: "15:00", off: day === "Tuesday" || day === "Thursday" })),
      timeOff: [],
      teams: true,
      inPerson: true,
      bookable: true,
    },
  );
  const days = l.hours.filter((h) => !h.off).length;
  const badDay = l.hours.find((h) => !h.off && h.to <= h.from);
  const people = useAsync(listPeopleToAdd, []);
  return (
    <Dialog
      title={lawyer ? lawyer.name : "Add a bookable lawyer"}
      onClose={onClose}
      wide
      footer={
        <>
          <span className={cn("mr-auto self-center text-xs", badDay ? "text-danger" : "text-stone")}>{badDay ? `${badDay.day} ends before it starts.` : `${days} days a week`}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={(!lawyer && !l.personId) || !days || !!badDay || (!l.teams && !l.inPerson)} onClick={() => onSave(l)}>
            {lawyer ? "Done" : "Add to Select Staff"}
          </Button>
        </>
      }
    >
      {!lawyer && (
        <>
          <Field label="Lawyer" hint="From Our People. Their photo, name and practice areas come from the profile.">
            <select
              value={l.personId ?? ""}
              onChange={(e) => {
                const person = people.data?.find((p) => p.id === e.target.value);
                if (person) setL({ ...l, personId: person.id, name: person.name, role: person.role });
              }}
              className={inputClass}
              autoFocus
            >
              <option value="">{people.loading ? "Loading people…" : "Pick someone"}</option>
              {people.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.role}
                </option>
              ))}
            </select>
          </Field>
          {!!people.error && <p className="mt-2 text-sm text-danger">{errorText(people.error)}</p>}
        </>
      )}
      <div className="mt-4">
        <HoursEditor hours={l.hours} onChange={(hours) => setL({ ...l, hours })} />
      </div>
      <Card title="Where" className="mt-4">
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Office
          <select value={l.office} onChange={(e) => setL({ ...l, office: e.target.value as Office })} className="bg-transparent text-right text-stone outline-none">
            {OFFICES.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <CheckRow label="Teams meetings" checked={l.teams} onChange={(teams) => setL({ ...l, teams })} />
        <CheckRow label={`In person at the ${l.office} office`} checked={l.inPerson} onChange={(inPerson) => setL({ ...l, inPerson })} />
        <ToggleRow label="Bookable" hint="Off hides them from Select Staff." checked={l.bookable} onChange={(bookable) => setL({ ...l, bookable })} />
      </Card>
    </Dialog>
  );
}

function TimeOffDialog({ lawyer, onClose, onSaved }: { lawyer: Bookable; onClose: () => void; onSaved: (l: Bookable, msg: string) => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [t, setT] = useState<TimeOff>({ id: demoId(), from: today, to: today, type: "Leave" });
  const [clash, setClash] = useState<Booking[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const days = Math.round((+new Date(t.to) - +new Date(t.from)) / 86_400_000) + 1;

  async function check(next: TimeOff) {
    setT(next);
    if (next.to < next.from) return setClash(null);
    try {
      setClash(await bookingsClashing(lawyer.id, next.from, next.to));
    } catch {
      setClash(null);
    }
  }

  return (
    <Dialog
      title="Add time off"
      onClose={onClose}
      footer={
        <>
          <span className="mr-auto self-center text-xs text-stone">{days > 0 ? `${days} ${days === 1 ? "day" : "days"}` : ""}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={days < 1 || busy}
            onClick={async () => {
              const range = `${new Date(t.from).getDate()}–${new Date(t.to).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
              setBusy(true);
              setError(null);
              try {
                const { lawyer: saved, affected } = await addTimeOff(lawyer, t);
                const moving = affected ? ` ${affected} ${affected === 1 ? "booking needs" : "bookings need"} moving: see Bookings.` : "";
                onSaved(saved, `${lawyer.name} can't be booked ${range}.${moving}`);
              } catch (err) {
                setError(errorText(err));
                setBusy(false);
              }
            }}
          >
            Add time off
          </Button>
        </>
      }
    >
      <p className="-mt-2 mb-3 text-xs text-stone">{lawyer.name}</p>
      <Card title="Dates">
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          From
          <input type="date" value={t.from} onChange={(e) => check({ ...t, from: e.target.value })} className="bg-transparent text-right text-stone outline-none" />
        </label>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          To
          <input type="date" value={t.to} min={t.from} onChange={(e) => check({ ...t, to: e.target.value })} className="bg-transparent text-right text-stone outline-none" />
        </label>
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Type
          <span className="flex rounded-lg bg-black/[0.05] p-0.5 text-sm">
            {(["Leave", "Court", "Other"] as const).map((x) => (
              <button key={x} type="button" aria-pressed={t.type === x} onClick={() => setT({ ...t, type: x })} className={cn("rounded-md px-3 py-1 hover:text-ink", t.type === x && "bg-white shadow-sm")}>
                {x}
              </button>
            ))}
          </span>
        </div>
      </Card>
      {!!clash?.length && (
        <p className="mt-4 rounded-lg bg-[#fdf1dc] px-4 py-3 text-sm text-[#8a5a00]">
          <span className="font-semibold">
            {clash.length} {clash.length === 1 ? "booking" : "bookings"} then.
          </span>{" "}
          {clash.map((b) => `${b.clientName} (${fmtDayTime(b.start)})`).join(", ")} will be listed so you can reschedule or reassign them.{" "}
          <Link href="/admin/bookings/" className="underline hover:opacity-70">
            Bookings
          </Link>
        </p>
      )}
      {lawyer.timeOff.length > 0 && (
        <Card title="Already added" className="mt-4">
          {lawyer.timeOff.map((x) => (
            <p key={x.id} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
              {x.type}
              <span className="text-stone">
                {fmtDate(x.from)} – {fmtDate(x.to)}
              </span>
            </p>
          ))}
        </Card>
      )}
      <p className="mt-3 text-xs text-stone">Public holidays are already blocked.</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function RulesTab({ rules, onSaved }: { rules: MeetingRules; onSaved: (r: MeetingRules) => void }) {
  const [r, setR] = useState(rules);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slots = Array.from({ length: 6 }, (_, i) => {
    const m = 10 * 60 + i * (r.minutes + r.gap);
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });
  const dirty = JSON.stringify(r) !== JSON.stringify(rules);
  return (
    <div className="mt-6 max-w-2xl space-y-6">
      <Card title="Meetings" note="Slots shown to clients follow these rules and each lawyer's hours.">
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Meeting length
          <span className="flex rounded-lg bg-black/[0.05] p-0.5 text-sm">
            {([30, 45, 60] as const).map((m) => (
              <button key={m} type="button" aria-pressed={r.minutes === m} onClick={() => setR({ ...r, minutes: m })} className={cn("rounded-md px-3 py-1 hover:text-ink", r.minutes === m && "bg-white shadow-sm")}>
                {m} min
              </button>
            ))}
          </span>
        </div>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Gap between meetings
          <select value={r.gap} onChange={(e) => setR({ ...r, gap: +e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {[...new Set([0, 10, 15, 30, r.gap])].sort((a, b) => a - b).map((g) => (
              <option key={g} value={g}>
                {g} minutes
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Clients can book
          <select value={r.weeksAhead} onChange={(e) => setR({ ...r, weeksAhead: +e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {[...new Set([2, 4, 6, 8, 12, r.weeksAhead])].sort((a, b) => a - b).map((w) => (
              <option key={w} value={w}>
                Up to {w} weeks ahead
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Earliest booking
          <select value={r.earliest} onChange={(e) => setR({ ...r, earliest: e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {["Same day", "Next day", "Next working day"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </Card>
      <Holidays days={r.holidays} onChange={(holidays) => setR({ ...r, holidays })} />
      <section>
        <h2 className="mb-2 text-sm font-semibold">What clients see in Book Time</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {slots.map((s) => (
            <span key={s} className="rounded-lg border border-black/10 bg-white py-2 text-center text-sm">
              {s}
            </span>
          ))}
        </div>
      </section>
      <Button variant="primary" disabled={!dirty} onClick={() => setConfirm(true)}>
        Publish
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
      {confirm && (
        <ConfirmPublish
          title={r.minutes !== rules.minutes ? `Make meetings ${r.minutes} minutes?` : "Publish the meeting rules?"}
          text="New bookings get the new slots straight away."
          changes={[
            ...(r.minutes !== rules.minutes ? ([["Meeting length", `${rules.minutes} → ${r.minutes} minutes`]] as [string, string][]) : []),
            ...(r.holidays.join() !== rules.holidays.join() ? ([["Public holidays", `${r.holidays.length} days blocked for everyone`]] as [string, string][]) : []),
            ["Existing bookings", "Stay as they are"],
          ]}
          onClose={() => setConfirm(false)}
          onConfirm={async () => {
            try {
              onSaved(await saveRules(r));
              setConfirm(false);
            } catch (err) {
              setError(errorText(err));
              setConfirm(false);
            }
          }}
        />
      )}
    </div>
  );
}

/** Days nobody can be booked, whatever their hours say. */
function Holidays({ days, onChange }: { days: string[]; onChange: (days: string[]) => void }) {
  const [day, setDay] = useState("");
  return (
    <Card title="Public holidays" note="Nobody can be booked on these days.">
      {days.map((d) => (
        <div key={d} className="flex items-center justify-between gap-4 px-4 py-2.5 text-[15px]">
          {fmtDate(d)}
          <button type="button" onClick={() => onChange(days.filter((x) => x !== d))} className="text-sm text-stone hover:text-danger">
            Remove
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-[15px]">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="bg-transparent text-stone outline-none" aria-label="Public holiday" />
        <button
          type="button"
          disabled={!day || days.includes(day)}
          onClick={() => {
            onChange([...days, day].sort());
            setDay("");
          }}
          className="text-sm font-medium disabled:opacity-40 enabled:hover:underline"
        >
          Add day
        </button>
      </div>
    </Card>
  );
}

const SAMPLE = {
  "{firstName}": "Chiamaka",
  "{lawyer}": "Dr. John Onyido",
  "{dateTime}": "Tuesday 15 December, 10:00",
  "{where}": "Microsoft Teams",
  "{reference}": "BKG-7KQ2MD",
  "{link}": "spaajibade.com/admin/bookings/…",
};
const fill = (s: string) => Object.entries(SAMPLE).reduce((acc, [k, v]) => acc.split(k).join(v), s);

function EmailDialog({ email, onClose, onSaved }: { email: EmailTemplate; onClose: () => void; onSaved: (e: EmailTemplate) => void }) {
  const [e, setE] = useState(email);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog
      title={email.name}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Discard
          </Button>
          <Button
            variant="primary"
            disabled={JSON.stringify(e) === JSON.stringify(email)}
            onClick={async () => {
              try {
                onSaved(await saveEmail(e));
              } catch (err) {
                setError(errorText(err));
              }
            }}
          >
            Publish
          </Button>
        </>
      }
    >
      {e.subject !== "" && (
        <Field label="Subject">
          <input value={e.subject} onChange={(x) => setE({ ...e, subject: x.target.value })} className={inputClass} />
        </Field>
      )}
      <Field label="Message" hint={e.subject === "" ? "Shown on the page after someone books. Up to 300 characters." : `Filled in for each booking: ${Object.keys(SAMPLE).join(", ")}.`}>
        <textarea value={e.body} onChange={(x) => setE({ ...e, body: x.target.value })} rows={7} maxLength={e.subject === "" ? 300 : 5000} className={textareaClass} />
      </Field>
      {e.ics !== undefined && (
        <Card className="mt-4">
          <CheckRow label="Add the meeting to the client's calendar (.ics)" checked={e.ics} onChange={(ics) => setE({ ...e, ics })} />
        </Card>
      )}
      <p className="mt-4 text-sm font-semibold">Live preview</p>
      <div className="mt-2 rounded-xl border border-black/10 bg-[#f9f8f5] p-4 text-sm leading-6">
        <p className="text-xs text-stone">From bookings@spaajibade.com</p>
        {e.subject && <p className="mt-1 font-semibold">{fill(e.subject)}</p>}
        <p className="mt-2 whitespace-pre-line">{fill(e.body)}</p>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function RemindersTab({ reminders, reminderEmail, onSaved }: { reminders: Reminders; reminderEmail?: EmailTemplate; onSaved: (r: Reminders) => void }) {
  const [r, setR] = useState(reminders);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(r) !== JSON.stringify(reminders);
  async function save() {
    try {
      onSaved(await saveReminders(r));
    } catch (err) {
      setError(errorText(err));
    }
  }
  return (
    <div className="mt-6 max-w-2xl space-y-6">
      {DESIGN_ONLY && (
        <Card title="Meeting links" note="Needs the Microsoft 365 calendar connection (Site settings › Integrations).">
          <ToggleRow label="Add a Microsoft Teams link to every confirmed booking" checked={r.teams} onChange={(teams) => setR({ ...r, teams, zoom: teams ? false : r.zoom })} />
          <ToggleRow label="Use Zoom instead" checked={r.zoom} onChange={(zoom) => setR({ ...r, zoom, teams: zoom ? false : r.teams })} />
        </Card>
      )}
      <Card title="Replies" note="Where a client's reply to a booking email goes.">
        <div className="px-4 py-3">
          <input type="email" value={r.replyTo} onChange={(e) => setR({ ...r, replyTo: e.target.value })} placeholder="lagosoffice@spaajibade.com" className="w-full bg-transparent text-[15px] outline-none" aria-label="Reply address" />
        </div>
      </Card>
      <Card title="Reminders">
        <ToggleRow label="Email the client the day before" checked={r.email} onChange={(email) => setR({ ...r, email })} />
        {DESIGN_ONLY && (
          <>
            <ToggleRow label="SMS reminder" checked={r.sms} onChange={(sms) => setR({ ...r, sms })} />
            <ToggleRow label="WhatsApp reminder" checked={r.whatsapp} onChange={(whatsapp) => setR({ ...r, whatsapp })} />
          </>
        )}
        <button type="button" onClick={() => setPreview(true)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] text-stone hover:text-ink">
          <Plus className="size-4" aria-hidden /> Preview the reminder
        </button>
      </Card>
      <Button variant="primary" disabled={!dirty} onClick={save}>
        Save
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
      {preview && (
        <Dialog
          title="Reminder email · the day before"
          onClose={() => setPreview(false)}
          wide
          footer={
            <>
              <Button onClick={() => setPreview(false)}>Close</Button>
            </>
          }
        >
          <div className="rounded-xl border border-black/10 bg-[#f9f8f5] p-4 text-sm leading-6">
            <p className="text-xs text-stone">To Chiamaka Obi</p>
            <p className="mt-1 font-semibold">{fill(reminderEmail?.subject ?? "")}</p>
            <p className="mt-2 whitespace-pre-line">{fill(reminderEmail?.body ?? "")}</p>
          </div>
        </Dialog>
      )}
    </div>
  );
}
