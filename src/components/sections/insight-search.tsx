import Form from "next/form";
import { Search } from "lucide-react";

/** The Insights listing's search box (A7), shown when the editor switches the search filter on. Keeps the chosen filters. */
export function InsightSearch({
  q,
  current,
}: {
  q?: string;
  current: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/insights"
      scroll={false}
      role="search"
      className="relative w-full lg:w-72"
    >
      {Object.entries(current).map(([name, value]) =>
        value && name !== "q" ? (
          <input key={name} type="hidden" name={name} value={value} />
        ) : null,
      )}
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={100}
        aria-label="Search insights"
        placeholder="Search insights"
        className="h-[42px] w-full rounded-[4px] border border-mist-300 bg-white pl-4 pr-11 text-[13px] text-ink shadow-xs placeholder:text-stone hover:border-ink"
      />
      <button
        type="submit"
        aria-label="Search"
        className="absolute inset-y-0 right-0 grid w-11 place-items-center text-stone hover:text-ink"
      >
        <Search className="size-4" aria-hidden />
      </button>
    </Form>
  );
}
