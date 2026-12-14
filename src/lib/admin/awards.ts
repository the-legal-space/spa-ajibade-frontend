import {
  adminJson,
  discardDraft,
  publishDoc,
  saveDoc,
  type DraftState,
  type Editable,
} from "@/lib/admin/api";
import { DEMO, demoDelay, demoId } from "@/lib/admin/demo";
import type { FieldDef } from "@/lib/admin/fields";
import { listAll } from "@/lib/admin/pick-options";

const AWARDS = "/admin/content/awards";
const READ_ONLY = ["status", "order", "legacy"];
const json = (body: unknown) => JSON.stringify(body);

export type AwardDoc = Editable & {
  title: string;
  year: number;
  badge: string | null;
  directory: string | null;
  awardedTo: string | null;
  status: "draft" | "published";
  draftState: DraftState;
  [key: string]: unknown;
};

export const AWARD_FIELDS: FieldDef[] = [
  { key: "title", label: "Title", type: "text", required: true, max: 200 },
  { key: "year", label: "Year", type: "number", required: true },
  { key: "badge", label: "Badge", type: "image" },
  {
    key: "directory",
    label: "Recognition directory",
    type: "pick",
    from: "directories",
    single: true,
    required: true,
  },
  {
    key: "awardedTo",
    label: "Awarded to",
    type: "pick",
    from: "people",
    single: true,
    hint: "Leave empty when the award is for the firm.",
  },
];

export function awardProblem(award: AwardDoc) {
  if (!award.title.trim()) return "Give the award a title.";
  if (!award.year || award.year < 1900) return "Give the award a valid year.";
  if (!award.directory) return "Choose a recognition directory.";
  return null;
}

const demoAward = (
  id: string,
  title: string,
  year: number,
  directory: string,
  awardedTo: string | null,
): AwardDoc => ({
  id,
  revision: 1,
  title,
  year,
  badge: null,
  directory,
  awardedTo,
  status: "published",
  draftState: {
    hasDraft: false,
    savedAt: null,
    savedBy: null,
    scheduledFor: null,
  },
});

let demoAwards: AwardDoc[] = [
  demoAward(
    "demo-award-chambers",
    "Chambers Global 2026",
    2026,
    "Chambers",
    null,
  ),
  demoAward(
    "demo-award-legal-500",
    "Legal 500 2026",
    2026,
    "Legal 500",
    "p-ajibade",
  ),
];

export async function listAwards() {
  if (DEMO) {
    await demoDelay();
    return structuredClone(demoAwards);
  }
  return listAll<AwardDoc>(AWARDS);
}

export async function getAward(id: string) {
  if (DEMO) {
    await demoDelay();
    const award = demoAwards.find((item) => item.id === id);
    if (!award) throw new Error("That award no longer exists.");
    return structuredClone(award);
  }
  const { data } = await adminJson<{ data: AwardDoc }>(`${AWARDS}/${id}`, {
    fresh: true,
  });
  return data;
}

export async function createAward(
  title: string,
  year: number,
  directory: string,
) {
  if (DEMO) {
    await demoDelay();
    const now = new Date().toISOString();
    const award: AwardDoc = {
      ...demoAward(demoId(), title.trim(), year, directory, null),
      status: "draft",
      draftState: {
        hasDraft: true,
        savedAt: now,
        savedBy: "you",
        scheduledFor: null,
      },
    };
    demoAwards = [award, ...demoAwards];
    return structuredClone(award);
  }
  const { data } = await adminJson<{ data: AwardDoc }>(AWARDS, {
    method: "POST",
    body: json({ title: title.trim(), year, directory }),
  });
  return data;
}

export async function saveAward(award: AwardDoc) {
  if (DEMO) {
    await demoDelay();
    const index = demoAwards.findIndex((item) => item.id === award.id);
    if (index < 0) throw new Error("That award no longer exists.");
    const saved = {
      ...structuredClone(award),
      revision: award.revision + 1,
      draftState: {
        hasDraft: true,
        savedAt: new Date().toISOString(),
        savedBy: "you",
        scheduledFor: null,
      },
    };
    demoAwards[index] = saved;
    return structuredClone(saved);
  }
  return saveDoc<AwardDoc>(`${AWARDS}/${award.id}`, award, READ_ONLY, "PATCH");
}

export async function publishAward(award: AwardDoc, at?: string) {
  if (DEMO) {
    const saved = await saveAward(award);
    const index = demoAwards.findIndex((item) => item.id === award.id);
    demoAwards[index] = {
      ...saved,
      status: "published",
      draftState: {
        hasDraft: false,
        savedAt: null,
        savedBy: null,
        scheduledFor: at ?? null,
      },
    };
    return structuredClone(demoAwards[index]);
  }
  const saved = await saveAward(award);
  await publishDoc(`${AWARDS}/${saved.id}`, { at });
  return getAward(saved.id);
}

export async function discardAward(id: string) {
  if (DEMO) {
    await demoDelay();
    const award = demoAwards.find((item) => item.id === id);
    if (!award) throw new Error("That award no longer exists.");
    award.draftState = {
      hasDraft: false,
      savedAt: null,
      savedBy: null,
      scheduledFor: null,
    };
    return structuredClone(award);
  }
  const { data } = await discardDraft<AwardDoc>(`${AWARDS}/${id}`);
  return data;
}

export async function deleteAward(id: string) {
  if (DEMO) {
    await demoDelay();
    demoAwards = demoAwards.filter((award) => award.id !== id);
    return;
  }
  await adminJson(`${AWARDS}/${id}`, { method: "DELETE" });
}

export async function orderAwards(ids: string[]) {
  if (DEMO) {
    await demoDelay();
    const byId = new Map(demoAwards.map((award) => [award.id, award]));
    demoAwards = ids
      .map((id) => byId.get(id))
      .filter((award): award is AwardDoc => !!award);
    return;
  }
  await adminJson(`${AWARDS}/reorder`, {
    method: "PATCH",
    body: json({ ids }),
  });
}
