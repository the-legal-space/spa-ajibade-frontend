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

const DEMO_PEOPLE: PersonOption[] = [
  {
    id: "p-ajibade",
    name: "Dr. Babatunde Ajibade, SAN",
    role: "Managing Partner",
  },
  { id: "p-onyido", name: "Dr. John Onyido", role: "Partner" },
  { id: "p-mayomi", name: "Kolawole Mayomi", role: "Partner" },
  { id: "p-olalere", name: "Peter Olalere", role: "Partner" },
  { id: "p-sandra", name: "Sandra Eke", role: "Senior Associate" },
  { id: "p-faruq", name: "Faruq Anifowose", role: "Associate" },
];

const DEMO_AREAS: AreaOption[] = [
  { id: "a-tax", title: "Tax" },
  { id: "a-corporate", title: "Corporate and Commercial" },
  { id: "a-disputes", title: "Dispute Resolution" },
  { id: "a-ip", title: "Intellectual Property" },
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
  if (DEMO) return Promise.resolve(DEMO_PEOPLE);
  people ??= loadPeople();
  people.catch(() => (people = null));
  return people;
}

export function listAreas() {
  if (DEMO) return Promise.resolve(DEMO_AREAS);
  areas ??= readPublic<AreaOption>("/practice-areas").then((list) =>
    list.data.map(({ id, title }) => ({ id, title })),
  );
  areas.catch(() => (areas = null));
  return areas;
}

/** Someone or an area was added, removed or moved: read the lists again next time. */
export function forgetDirectory() {
  people = null;
  areas = null;
  clearAdminCache();
}
