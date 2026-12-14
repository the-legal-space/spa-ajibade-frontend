import { adminJson } from "@/lib/admin/api";
import { DEMO, demoDelay } from "@/lib/admin/demo";
import {
  createStory,
  getStory,
  saveStory,
} from "@/lib/admin/responsible-business";

const json = (body: unknown) => JSON.stringify(body);

export async function tagStories(
  ids: string[],
  tag: { cause?: string; partner?: string },
) {
  const exactlyOne = (tag.cause ? 1 : 0) + (tag.partner ? 1 : 0) === 1;
  if (!exactlyOne) {
    throw new Error("Choose exactly one cause or partner.");
  }
  if (DEMO) {
    await demoDelay();
    for (const id of ids) {
      const story = await getStory(id);
      if (tag.cause) story.causes = [tag.cause];
      if (tag.partner) story.partners = [tag.partner];
      await saveStory(story);
    }
    return;
  }
  await adminJson("/admin/stories/tag", {
    method: "POST",
    body: json({ ids, ...tag }),
  });
}

export type MoveCandidate = {
  id: string;
  title: string;
  summary?: string | null;
  publishedAt?: string | null;
};

export async function listMoveCandidates() {
  if (DEMO) {
    await demoDelay();
    return [
      {
        id: "demo-insight-clinic",
        title: "Free legal clinic, Surulere",
        summary: "A community legal clinic for local residents.",
        publishedAt: "2026-11-10T10:00:00.000Z",
      },
      {
        id: "demo-insight-books",
        title: "Books for Ibadan schools",
        summary: "A book donation to schools in Ibadan.",
        publishedAt: "2026-10-20T10:00:00.000Z",
      },
    ] satisfies MoveCandidate[];
  }
  const { data } = await adminJson<{ data: MoveCandidate[] }>(
    "/admin/stories/move-candidates",
  );
  return data;
}

export async function moveInsightToStory(id: string) {
  if (DEMO) {
    await demoDelay();
    const candidate = (await listMoveCandidates()).find(
      (item) => item.id === id,
    );
    if (!candidate) throw new Error("That post is no longer available.");
    const story = await createStory(candidate.title);
    story.summary = candidate.summary ?? story.summary;
    await saveStory(story);
    return;
  }
  await adminJson(`/admin/stories/move-from-insight/${id}`, {
    method: "POST",
  });
}
