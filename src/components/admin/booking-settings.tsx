"use client";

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
import {
  Button,
  Card,
  CountChip,
  PageHeader,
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

const WEEKDAY_SET = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const hoursSummary = (l: Bookable) => {
  const on = l.hours.filter((h) => !h.off);
  const first = on[0];
  if (!first) return "No days set";
  const sameTimes = on.every((h) => h.from === first.from && h.to === first.to);
  const days =
    on.length === 5 && on.every((h) => WEEKDAY_SET.includes(h.day))
      ? "Mon to Fri"
      : on.map((h) => h.day.slice(0, 3)).join(", ");
  return sameTimes ? `${days}, ${first.from} to ${first.to}` : `${days}, times vary`;
};
const initials = (name: string) =>
  name
    .replace(/\b(Dr|SAN|Prof)\b\.?,?/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("");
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
      <PageHeader
        title="Discuss a Mandate"
        chip={
          <a href="https://www.spaajibade.com/discuss/" target="_blank" rel="noreferrer" className="hover:underline">
            <CountChip>spaajibade.com/discuss</CountChip>
          </a>
        }
        meta="The booking form behind the Discuss a Mandate button. Each booking is emailed to the person picked."
        actions={
          tab === "lawyers" ? (
            <Button variant="primary" onClick={() => setEditing("new")}>
              <Plus className="size-4" aria-hidden /> Add a person
            </Button>
          ) : undefined
        }
      />
      <div className="mt-6 overflow-x-auto">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: "form", label: "The form" },
            { value: "lawyers", label: "Who can be booked" },
            { value: "availability", label: "Hours and time off" },
            { value: "rules", label: "Call rules" },
            { value: "emails", label: "Emails" },
            { value: "reminders", label: "Reminders" },
          ]}
        />
      </div>
      <LoadState loading={loading} error={error} onRetry={reload} label="booking settings" />

      {data && tab === "form" && (
        <div className="mt-6 max-w-2xl space-y-6">
          <Card title="The three steps people go through" note="The step names are changed in Shared blocks › System page texts.">
            {data.form.steps.map((s, i) => (
              <div key={s} className="flex justify-between px-4 py-3 text-[15px]">
                <span>
                  {i + 1}. {s}
                </span>
              </div>
            ))}
          </Card>
          <Card title="What step 1 asks for" note="These can't be changed here. The answers come in the booking email.">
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
          {!data.lawyers.length && (
            <p className="mb-4 rounded-xl bg-cobalt-50 px-4 py-3 text-sm leading-6 text-cobalt-600">
              Nobody has been added here yet, so the website is showing its own built-in list of 8 people. Once you
              add someone, the website shows only the people on this list.
            </p>
          )}
          <Table head={["Name", tab === "lawyers" ? "Title and practice areas" : "Title", "Hours", "On the form"]}>
            {data.lawyers.map((l) => {
              const leave = onLeave(l);
              return (
                <tr key={l.id} className="border-b border-[#f0f2f5] last:border-0 hover:bg-[#f5f7fa]">
                  <td className="py-3.5 pl-5 pr-4">
                    <button type="button" onClick={() => setEditing(l)} className="flex items-center gap-3 text-left font-medium hover:underline">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-cobalt text-xs text-white">
                        {initials(l.name)}
                      </span>
                      {l.name}
                    </button>
                  </td>
                  <td className="px-4 py-3.5 text-stone">
                    <span className="block">{l.role}</span>
                    {tab === "lawyers" && !!l.areas?.length && (
                      <span className="mt-0.5 block text-[13px] text-[#98a2b3]">{l.areas.join(" · ")}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-stone">{leave ? `On ${leave.type.toLowerCase()} ${new Date(leave.from).getDate()}–${new Date(leave.to).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : hoursSummary(l)}</td>
                  <td className="px-4 py-3.5">
                    {leave ? <StatusPill tone="amber">Away · {leave.type}</StatusPill> : l.bookable ? <StatusPill tone="dot">Shown</StatusPill> : <StatusPill tone="outline">Hidden</StatusPill>}
                  </td>
                  <td className="whitespace-nowrap pr-4 text-right">
                    {tab === "availability" && (
                      <button type="button" onClick={() => setTimeOff(l)} className="text-sm font-medium text-cobalt hover:underline">
                        Add time off
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
          <p className="mt-4 text-center text-sm text-stone">
            {tab === "lawyers"
              ? "These are the people shown in step 2 of the form. Click a name to change their hours or hide them."
              : "All times are Lagos time. The website also keeps 13:00 to 14:00 free for lunch. Click a name to change their days and hours, and use Add time off for leave or court days."}
          </p>
        </div>
      )}

      {data && tab === "rules" && (
        <RulesTab
          rules={data.rules}
          onSaved={(rules) => {
            setData({ ...data, rules });
            showToast("Call rules published. New bookings follow them.");
          }}
        />
      )}

      {data && tab === "emails" && (
        <div className="mt-6 max-w-2xl">
          <Card title="Messages sent for each booking" note="Click one to change its words. Words in {brackets} are filled in for each booking, for example {firstName} becomes the client's first name.">
            {data.emails.map((e) => (
              <button key={e.id} type="button" onClick={() => setEmail(e)} className="flex w-full justify-between gap-4 px-4 py-3 text-left text-[15px] hover:bg-[#f5f7fa]">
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
          reminderEmail={data.emails.find((e) => /reminder/i.test(e.name))}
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
          onSave={(l) => saveLawyer(l, editing === "new" ? `${l.name} is now on the form.` : `${l.name} saved.`)}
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
    <Card title="Days and hours they can be booked">
      {hours.map((h, i) => (
        <div key={h.day} className="flex items-center gap-3 px-4 py-2.5 text-[15px]">
          <span className="w-24 font-medium">{h.day}</span>
          {h.off ? (
            <span className="flex-1 text-stone">Not available</span>
          ) : (
            <span className="flex flex-1 items-center gap-2">
              <input type="time" value={h.from} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, from: e.target.value } : x)))} className="bg-transparent outline-none" aria-label={`${h.day} from`} />
              –
              <input type="time" value={h.to} onChange={(e) => onChange(hours.map((x, j) => (j === i ? { ...x, to: e.target.value } : x)))} className="bg-transparent outline-none" aria-label={`${h.day} to`} />
            </span>
          )}
          <button type="button" onClick={() => onChange(hours.map((x, j) => (j === i ? { ...x, off: !x.off } : x)))} className={cn("text-sm hover:underline", h.off ? "font-medium text-cobalt" : "text-stone hover:text-danger")}>
            {h.off ? "Add day" : "Remove day"}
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
      title={lawyer ? lawyer.name : "Add a person to the form"}
      onClose={onClose}
      wide
      footer={
        <>
          <span className={cn("mr-auto self-center text-xs", badDay ? "text-danger" : "text-stone")}>{badDay ? `${badDay.day}: the end time is before the start time.` : `${days} ${days === 1 ? "day" : "days"} a week`}</span>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={(!lawyer && !l.personId) || !days || !!badDay || (!l.teams && !l.inPerson)} onClick={() => onSave(l)}>
            {lawyer ? "Save" : "Add to the form"}
          </Button>
        </>
      }
    >
      {!lawyer && (
        <>
          <Field label="Who" hint="From Our People. Their name, title and practice areas come from their profile.">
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
      <Card title="How they meet" className="mt-4">
        <CheckRow label="On Microsoft Teams" checked={l.teams} onChange={(teams) => setL({ ...l, teams })} />
        <CheckRow label="In person at the office" checked={l.inPerson} onChange={(inPerson) => setL({ ...l, inPerson })} />
        {l.inPerson && (
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Which office
          <select value={l.office} onChange={(e) => setL({ ...l, office: e.target.value as Office })} className="bg-transparent text-right text-stone outline-none">
            {OFFICES.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        )}
      </Card>
      <Card className="mt-4">
        <ToggleRow label="Show on the form" hint="Turn off to take them off step 2 for now, without deleting their hours." checked={l.bookable} onChange={(bookable) => setL({ ...l, bookable })} />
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
      title={`Time off for ${lawyer.name}`}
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
      <p className="-mt-2 mb-3 text-sm text-stone">People can&apos;t book them on these days.</p>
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
          Reason
          <span className="flex rounded-lg bg-[#f2f4f7] p-0.5 text-sm">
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
          {clash.map((b) => `${b.clientName} (${fmtDayTime(b.start)})`).join(", ")} already booked then. Let them know so the call can be moved.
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
      <p className="mt-3 text-xs text-stone">Days the whole firm is closed go under Call rules › Closed days.</p>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Dialog>
  );
}

function RulesTab({ rules, onSaved }: { rules: MeetingRules; onSaved: (r: MeetingRules) => void }) {
  const [r, setR] = useState(rules);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slots = Array.from({ length: 6 }, (_, i) => {
    const m = 9 * 60 + i * (r.minutes + r.gap);
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });
  const dirty = JSON.stringify(r) !== JSON.stringify(rules);
  return (
    <div className="mt-6 max-w-2xl space-y-6">
      <Card title="Calls" note="The times people can pick in step 3 follow these rules and each person's hours.">
        <div className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          How long a call is
          <span className="flex rounded-lg bg-[#f2f4f7] p-0.5 text-sm">
            {([30, 45, 60] as const).map((m) => (
              <button key={m} type="button" aria-pressed={r.minutes === m} onClick={() => setR({ ...r, minutes: m })} className={cn("rounded-md px-3 py-1 hover:text-ink", r.minutes === m && "bg-white shadow-sm")}>
                {m} min
              </button>
            ))}
          </span>
        </div>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Break between calls
          <select value={r.gap} onChange={(e) => setR({ ...r, gap: +e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {[...new Set([0, 10, 15, 30, r.gap])].sort((a, b) => a - b).map((g) => (
              <option key={g} value={g}>
                {g ? `${g} minutes` : "No break"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          How far ahead people can book
          <select value={r.weeksAhead} onChange={(e) => setR({ ...r, weeksAhead: +e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {[...new Set([2, 4, 6, 8, 12, r.weeksAhead])].sort((a, b) => a - b).map((w) => (
              <option key={w} value={w}>
                {w ? `Up to ${w} weeks` : "No limit"}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-4 px-4 py-3 text-[15px]">
          Soonest someone can book
          <select value={r.earliest} onChange={(e) => setR({ ...r, earliest: e.target.value })} className="bg-transparent text-right text-stone outline-none">
            {(
              [
                ["Same day", "Later the same day"],
                ["Next day", "From tomorrow"],
                ["Next working day", "From the next working day"],
              ] as const
            ).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </Card>
      <Holidays days={r.holidays} onChange={(holidays) => setR({ ...r, holidays })} />
      <section>
        <h2 className="mb-2 text-sm font-semibold">Example: the first times someone sees in step 3</h2>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {slots.map((s) => (
            <span key={s} className="rounded-lg border border-[#e4e7ec] bg-white py-2 text-center text-sm">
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
          title={r.minutes !== rules.minutes ? `Make calls ${r.minutes} minutes?` : "Publish the call rules?"}
          text="New bookings follow the new rules straight away."
          changes={[
            ...(r.minutes !== rules.minutes ? ([["Call length", `${rules.minutes} → ${r.minutes} minutes`]] as [string, string][]) : []),
            ...(r.holidays.join() !== rules.holidays.join() ? ([["Closed days", `${r.holidays.length} ${r.holidays.length === 1 ? "day" : "days"} nobody can be booked`]] as [string, string][]) : []),
            ["Bookings already made", "Stay as they are"],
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
    <Card title="Closed days" note="Nobody can be booked on these days, for example public holidays or a firm retreat.">
      {!days.length && <p className="px-4 py-3 text-[15px] text-stone">No closed days yet.</p>}
      {days.map((d) => (
        <div key={d} className="flex items-center justify-between gap-4 px-4 py-2.5 text-[15px]">
          {fmtDate(d)}
          <button type="button" onClick={() => onChange(days.filter((x) => x !== d))} className="text-sm text-stone hover:text-danger">
            Remove
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-[15px]">
        <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="bg-transparent text-stone outline-none" aria-label="Closed day" />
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
      <div className="mt-2 rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-4 text-sm leading-6">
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
      <Card title="Replies" note="When a client replies to a booking email, the reply goes to this address.">
        <div className="px-4 py-3">
          <input type="email" value={r.replyTo} onChange={(e) => setR({ ...r, replyTo: e.target.value })} placeholder="lagosoffice@spaajibade.com" className="w-full bg-transparent text-[15px] outline-none" aria-label="Reply address" />
        </div>
      </Card>
      <Card title="Reminders">
        <ToggleRow label="Email the client a reminder the day before" checked={r.email} onChange={(email) => setR({ ...r, email })} />
        {DESIGN_ONLY && (
          <>
            <ToggleRow label="SMS reminder" checked={r.sms} onChange={(sms) => setR({ ...r, sms })} />
            <ToggleRow label="WhatsApp reminder" checked={r.whatsapp} onChange={(whatsapp) => setR({ ...r, whatsapp })} />
          </>
        )}
        <button type="button" onClick={() => setPreview(true)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[15px] text-stone hover:text-ink">
          See what the reminder says
        </button>
      </Card>
      <Button variant="primary" disabled={!dirty} onClick={save}>
        Save
      </Button>
      {error && <p className="text-sm text-danger">{error}</p>}
      {preview && (
        <Dialog
          title="The reminder email, sent the day before"
          onClose={() => setPreview(false)}
          wide
          footer={
            <>
              <Button onClick={() => setPreview(false)}>Close</Button>
            </>
          }
        >
          <div className="rounded-xl border border-[#e4e7ec] bg-[#f9fafb] p-4 text-sm leading-6">
            <p className="text-xs text-stone">To Chiamaka Obi</p>
            <p className="mt-1 font-semibold">{fill(reminderEmail?.subject ?? "")}</p>
            <p className="mt-2 whitespace-pre-line">{fill(reminderEmail?.body ?? "")}</p>
          </div>
        </Dialog>
      )}
    </div>
  );
}
