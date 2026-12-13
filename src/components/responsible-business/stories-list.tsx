"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import type { Cause, StoryCard as Story } from "@/lib/api/schemas";
import {
  FilterTabs,
  ListingResults,
  Pagination,
} from "@/components/ui/listing-controls";
import { CmsIcon } from "@/components/ui/icon";
import { MotionList, MotionListItem } from "@/components/ui/motion-primitives";
import { StoryCard } from "./story-card";

const BASE = "/responsible-business";
const PAGE_SIZE = 15;

type Props = { stories: Story[]; causes: Cause[] };

/** The stories grid with its cause and year filters (A13), read from the address so a filtered view can be shared. */
export function StoriesList(props: Props) {
  return (
    <Suspense fallback={<StoriesView {...props} params={null} />}>
      <StoriesFromUrl {...props} />
    </Suspense>
  );
}

function StoriesFromUrl(props: Props) {
  return <StoriesView {...props} params={useSearchParams()} />;
}

function StoriesView({
  stories,
  causes,
  params,
}: Props & { params: Pick<URLSearchParams, "get"> | null }) {
  const cause = params?.get("cause") || undefined;
  const year = params?.get("year") || undefined;
  const requestedPage = Number(params?.get("page"));

  const years = [
    ...new Set(
      stories
        .map((s) => s.startDate?.slice(0, 4))
        .filter((y): y is string => !!y),
    ),
  ]
    .sort()
    .reverse();
  const found = stories.filter(
    (s) =>
      (!cause || s.causes.some((c) => c.slug === cause)) &&
      (!year || s.startDate?.startsWith(year)),
  );
  const totalPages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0
      ? Math.min(requestedPage, totalPages)
      : 1;
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const current = { cause, year };
  const chosen = causes.find((c) => c.slug === cause);

  return (
    <>
      {causes.length > 0 || years.length > 1 ? (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {causes.length > 0 ? (
            <FilterTabs
              options={[
                { value: "", label: "All causes" },
                ...causes.map((c) => ({ value: c.slug, label: c.name })),
              ]}
              param="cause"
              base={BASE}
              current={current}
              label="Filter by cause"
            />
          ) : null}
          {years.length > 1 ? (
            <FilterTabs
              options={[
                { value: "", label: "All years" },
                ...years.map((y) => ({ value: y, label: y })),
              ]}
              param="year"
              base={BASE}
              current={current}
              label="Filter by year"
            />
          ) : null}
        </div>
      ) : null}

      {chosen && (chosen.icon || chosen.description) ? (
        <p className="mt-6 flex max-w-3xl items-start gap-3 text-[15px] leading-7 text-ink-700">
          {chosen.icon ? (
            <CmsIcon name={chosen.icon} className="mt-0.5 size-6 shrink-0" />
          ) : null}
          <span>{chosen.description ?? chosen.name}</span>
        </p>
      ) : null}

      <ListingResults>
        {shown.length > 0 ? (
          <MotionList
            key={`${cause}|${year}|${page}`}
            className="mt-10 grid gap-x-4 gap-y-12 md:grid-cols-2 lg:grid-cols-3"
          >
            {shown.map((story) => (
              <MotionListItem key={story.slug}>
                <StoryCard story={story} />
              </MotionListItem>
            ))}
          </MotionList>
        ) : (
          <p className="mt-10 rounded-xl bg-mist p-10 text-center text-stone">
            {cause || year
              ? "No stories match these filters yet."
              : "No stories have been published yet."}
          </p>
        )}
        <Pagination
          page={page}
          totalPages={totalPages}
          base={BASE}
          current={current}
        />
      </ListingResults>
    </>
  );
}
