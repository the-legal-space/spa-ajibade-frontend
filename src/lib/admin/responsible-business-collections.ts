import {
  adminJson,
  discardDraft,
  publishDoc,
  saveDoc,
  type DraftState,
  type Editable,
} from "@/lib/admin/api";
import { livePage } from "@/lib/admin/demo-live";
import { DEMO, demoDelay, demoId } from "@/lib/admin/demo";
import type { FieldDef } from "@/lib/admin/fields";
import { listAll } from "@/lib/admin/pick-options";

const json = (body: unknown) => JSON.stringify(body);
const READ_ONLY = ["status", "order", "legacy"];

export type CollectionKind = "cause" | "partner" | "pro-bono";

export type CollectionDoc = Editable & {
  name?: string;
  title?: string;
  slug?: string;
  icon?: string | null;
  description?: string | null;
  logo?: string | null;
  website?: string | null;
  practiceArea?: string | null;
  summary?: string | null;
  beneficiary?: string | null;
  year?: number | null;
  status?: "draft" | "published";
  draftState: DraftState;
  [key: string]: unknown;
};

export const COLLECTION_FIELDS: Record<CollectionKind, FieldDef[]> = {
  cause: [
    { key: "name", label: "Name", type: "text", required: true, max: 120 },
    { key: "slug", label: "Address", type: "text", required: true, max: 160 },
    { key: "description", label: "Description", type: "long", max: 600 },
  ],
  partner: [
    { key: "name", label: "Name", type: "text", required: true, max: 120 },
    { key: "slug", label: "Address", type: "text", required: true, max: 160 },
    { key: "logo", label: "Logo", type: "image" },
    { key: "website", label: "Website", type: "text", max: 300 },
    { key: "description", label: "Description", type: "long", max: 600 },
  ],
  "pro-bono": [
    { key: "title", label: "Title", type: "text", required: true, max: 200 },
    {
      key: "practiceArea",
      label: "Practice area",
      type: "pick",
      from: "areas",
      single: true,
    },
    {
      key: "summary",
      label: "Summary",
      type: "long",
      required: true,
      max: 800,
    },
    { key: "beneficiary", label: "Beneficiary", type: "text", max: 200 },
    { key: "year", label: "Year", type: "number", required: true },
  ],
};

export const COLLECTION_LABEL: Record<CollectionKind, string> = {
  cause: "Cause",
  partner: "Partner",
  "pro-bono": "Pro bono highlight",
};

const COLLECTION_PATH: Record<CollectionKind, string> = {
  cause: "/admin/content/causes",
  partner: "/admin/content/partners",
  "pro-bono": "/admin/content/pro-bono",
};

export function collectionTitle(kind: CollectionKind, doc: CollectionDoc) {
  return kind === "pro-bono" ? (doc.title ?? "") : (doc.name ?? "");
}

export function collectionProblem(kind: CollectionKind, doc: CollectionDoc) {
  const title = collectionTitle(kind, doc).trim();
  if (!title)
    return `Give this ${COLLECTION_LABEL[kind].toLowerCase()} a name.`;
  if (kind === "pro-bono" && (!doc.year || doc.year < 1900)) {
    return "Give the highlight a valid year.";
  }
  return null;
}

const demoCollection = (
  id: string,
  kind: CollectionKind,
  title: string,
): CollectionDoc => ({
  id,
  revision: 1,
  ...(kind === "pro-bono" ? { title } : { name: title }),
  slug: title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, ""),
  icon: kind === "cause" ? "heart" : null,
  description: kind === "cause" || kind === "partner" ? "Sample record." : null,
  logo: null,
  website: null,
  practiceArea: null,
  summary: kind === "pro-bono" ? "Sample pro bono work." : null,
  beneficiary: kind === "pro-bono" ? "Community group" : null,
  year: kind === "pro-bono" ? 2026 : null,
  status: "published",
  draftState: {
    hasDraft: false,
    savedAt: null,
    savedBy: null,
    scheduledFor: null,
  },
});

const demoCollections: Record<CollectionKind, CollectionDoc[]> = {
  cause: [
    demoCollection("demo-cause-community", "cause", "Community"),
    demoCollection("demo-cause-education", "cause", "Education"),
  ],
  partner: [
    demoCollection("demo-partner-food-bank", "partner", "Lagos Food Bank"),
    demoCollection("demo-partner-slum2school", "partner", "Slum2School"),
  ],
  "pro-bono": [
    demoCollection(
      "demo-pro-bono-clinic",
      "pro-bono",
      "Free legal clinic, Surulere",
    ),
  ],
};

/** Demo mode: the causes, partners and pro bono work the live page lists (none yet). Read once. */
let liveCollectionsLoaded: Promise<void> | null = null;
function loadLiveCollections() {
  liveCollectionsLoaded ??= livePage<{ causes?: unknown[]; partners?: unknown[]; proBono?: unknown[] }>(
    "responsible-business",
  ).then((page) => {
    if (!page) return;
    const live = { cause: page.causes, partner: page.partners, "pro-bono": page.proBono };
    for (const kind of Object.keys(live) as CollectionKind[]) {
      const items = (live[kind] ?? []) as { id?: string; name?: string; title?: string }[];
      demoCollections[kind] = items.map((item, i) =>
        demoCollection(item.id ?? `live-${kind}-${i}`, kind, item.name ?? item.title ?? ""),
      );
    }
  });
  return liveCollectionsLoaded;
}

export async function listCollections(kind: CollectionKind) {
  if (DEMO) {
    await loadLiveCollections();
    await demoDelay();
    return structuredClone(demoCollections[kind]);
  }
  return listAll<CollectionDoc>(COLLECTION_PATH[kind]);
}

export async function getCollection(kind: CollectionKind, id: string) {
  if (DEMO) {
    await loadLiveCollections();
    await demoDelay();
    const doc = demoCollections[kind].find((item) => item.id === id);
    if (!doc) throw new Error("That record no longer exists.");
    return structuredClone(doc);
  }
  const { data } = await adminJson<{ data: CollectionDoc }>(
    `${COLLECTION_PATH[kind]}/${id}`,
    { fresh: true },
  );
  return data;
}

export async function createCollection(kind: CollectionKind, title: string) {
  if (DEMO) {
    await demoDelay();
    const doc = demoCollection(demoId(), kind, title.trim());
    doc.status = "draft";
    doc.draftState = {
      hasDraft: true,
      savedAt: new Date().toISOString(),
      savedBy: "you",
      scheduledFor: null,
    };
    demoCollections[kind] = [doc, ...demoCollections[kind]];
    return structuredClone(doc);
  }
  const body =
    kind === "pro-bono" ? { title: title.trim() } : { name: title.trim() };
  const { data } = await adminJson<{ data: CollectionDoc }>(
    COLLECTION_PATH[kind],
    { method: "POST", body: json(body) },
  );
  return data;
}

export async function saveCollection(kind: CollectionKind, doc: CollectionDoc) {
  if (DEMO) {
    await demoDelay();
    const i = demoCollections[kind].findIndex((item) => item.id === doc.id);
    if (i < 0) throw new Error("That record no longer exists.");
    const saved = {
      ...structuredClone(doc),
      revision: doc.revision + 1,
      draftState: {
        hasDraft: true,
        savedAt: new Date().toISOString(),
        savedBy: "you",
        scheduledFor: null,
      },
    };
    demoCollections[kind][i] = saved;
    return structuredClone(saved);
  }
  return saveDoc<CollectionDoc>(
    `${COLLECTION_PATH[kind]}/${doc.id}`,
    doc,
    READ_ONLY,
    "PATCH",
  );
}

export async function publishCollection(
  kind: CollectionKind,
  doc: CollectionDoc,
  at?: string,
) {
  if (DEMO) {
    const saved = await saveCollection(kind, doc);
    const i = demoCollections[kind].findIndex((item) => item.id === doc.id);
    demoCollections[kind][i] = {
      ...saved,
      status: "published",
      draftState: {
        hasDraft: false,
        savedAt: null,
        savedBy: null,
        scheduledFor: at ?? null,
      },
    };
    return structuredClone(demoCollections[kind][i]);
  }
  const saved = await saveCollection(kind, doc);
  await publishDoc(`${COLLECTION_PATH[kind]}/${saved.id}`, { at });
  return getCollection(kind, saved.id);
}

export async function discardCollection(kind: CollectionKind, id: string) {
  if (DEMO) {
    await demoDelay();
    const doc = demoCollections[kind].find((item) => item.id === id);
    if (!doc) throw new Error("That record no longer exists.");
    doc.draftState = {
      hasDraft: false,
      savedAt: null,
      savedBy: null,
      scheduledFor: null,
    };
    return structuredClone(doc);
  }
  const { data } = await discardDraft<CollectionDoc>(
    `${COLLECTION_PATH[kind]}/${id}`,
  );
  return data;
}

export async function deleteCollection(kind: CollectionKind, id: string) {
  if (DEMO) {
    await demoDelay();
    demoCollections[kind] = demoCollections[kind].filter(
      (item) => item.id !== id,
    );
    return;
  }
  await adminJson(`${COLLECTION_PATH[kind]}/${id}`, { method: "DELETE" });
}

export async function orderCollections(kind: CollectionKind, ids: string[]) {
  if (DEMO) {
    await demoDelay();
    const byId = new Map(demoCollections[kind].map((item) => [item.id, item]));
    demoCollections[kind] = ids
      .map((id) => byId.get(id))
      .filter((item): item is CollectionDoc => !!item);
    return;
  }
  await adminJson(`${COLLECTION_PATH[kind]}/reorder`, {
    method: "PATCH",
    body: json({ ids }),
  });
}
