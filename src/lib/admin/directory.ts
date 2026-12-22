// The firm's people and practice areas, for pickers on any screen. They come from the public lists, so a
// picker works whatever the signed-in person's permissions are.

import { API_BASE_URL } from "@/lib/env";
import { clearAdminCache } from "@/lib/admin/api";
import { DEMO } from "@/lib/admin/demo";

export type PersonOption = { id: string; name: string; role: string };
export type AreaOption = { id: string; title: string };

type PublicPage<T> = { data: T[]; meta?: { totalPages: number } };

async function readPublic<T>(path: string) {
  const res = await fetch(`${API_BASE_URL}${path}`);
  if (!res.ok) throw new Error("Couldn't load the list. Try again.");
  return (await res.json()) as PublicPage<T>;
}

/** The live lists as they were when this was written: used only in demo mode when the API can't be reached. */
const DEMO_PEOPLE: PersonOption[] = [
  { id: "6abbcc2411fbbe763d07aea7", name: "Dr. Babatunde Ajibade, SAN, FCIArb", role: "Managing Partner" },
  { id: "6abbcc2411fbbe763d07aea9", name: "Dr. John Onyido", role: "Partner" },
  { id: "6abbcc2411fbbe763d07aeab", name: "Dr. Kolawole Mayomi, FCIArb", role: "Partner" },
  { id: "6abbcc2411fbbe763d07aead", name: "Peter Olalere, MCIArb", role: "Associate Partner" },
  { id: "6abbcc2511fbbe763d07aeb7", name: "David Essien", role: "Senior Associate" },
  { id: "6ac69e99b2127f8383cf1077", name: "Faruq Anifowose", role: "Trainee Associate" },
];

const DEMO_AREAS: AreaOption[] = [
  { id: "6abbcc2211fbbe763d07ae95", title: "Company Secretarial" },
  { id: "6abbcc2211fbbe763d07ae97", title: "Corporate Finance & Capital Markets" },
  { id: "6abbcc2211fbbe763d07ae99", title: "Data Protection & Privacy" },
  { id: "6abbcc2311fbbe763d07ae9b", title: "Dispute Resolution & Arbitration" },
  { id: "6abbcc2311fbbe763d07ae9d", title: "Energy & Natural Resources" },
  { id: "6abbcc2311fbbe763d07ae9f", title: "Intellectual Property" },
  { id: "6abbcc2311fbbe763d07aea1", title: "Real Estate & Succession" },
  { id: "6abbcc2311fbbe763d07aea3", title: "Tax" },
  { id: "6abbcc2411fbbe763d07aea5", title: "Telecommunications Regulatory" },
];

let people: Promise<PersonOption[]> | null = null;
let areas: Promise<AreaOption[]> | null = null;

async function loadPeople() {
  type Person = { id: string; displayName: string; roleLabel: string };
  const all: Person[] = [];
  for (let page = 1; ; page++) {
    const list = await readPublic<Person>(`/people?page=${page}&pageSize=50`);
    all.push(...list.data);
    if (page >= (list.meta?.totalPages ?? 1)) break;
  }
  return all.map((p) => ({ id: p.id, name: p.displayName, role: p.roleLabel }));
}

/** Everyone on Our People. Read once per visit. */
export function listPeople() {
  // Demo mode reads the same public list, so pickers show the firm's real people.
  if (DEMO) return (people ??= loadPeople().catch(() => DEMO_PEOPLE));
  people ??= loadPeople();
  people.catch(() => (people = null));
  return people;
}

const loadAreas = () =>
  readPublic<AreaOption>("/practice-areas?pageSize=50").then((list) =>
    list.data.map(({ id, title }) => ({ id, title })),
  );

export function listAreas() {
  if (DEMO) return (areas ??= loadAreas().catch(() => DEMO_AREAS));
  areas ??= loadAreas();
  areas.catch(() => (areas = null));
  return areas;
}

/** Someone or an area was added, removed or moved: read the lists again next time. */
export function forgetDirectory() {
  people = null;
  areas = null;
  clearAdminCache();
}
