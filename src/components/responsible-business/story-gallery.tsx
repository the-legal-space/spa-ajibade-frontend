"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { StoryDetail } from "@/lib/api/schemas";
import { Media } from "@/components/ui/media";

/** A story's photos (A13): a grid that opens each one full size. Arrow keys move between them and Escape closes. */
export function StoryGallery({ items }: { items: StoryDetail["gallery"] }) {
  const [index, setIndex] = useState<number | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const open = index !== null;
  const go = (step: number) =>
    setIndex((i) =>
      i === null ? i : (i + step + items.length) % items.length,
    );

  useEffect(() => {
    const el = ref.current;
    if (!el || !open) return;
    el.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      el.close();
      document.documentElement.style.overflow = "";
    };
  }, [open]);

  if (items.length === 0) return null;
  const current = index === null ? null : items[index];
  const arrow =
    "absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white hover:bg-black/80";

  return (
    <>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3">
        {items.map((item, i) => (
          <li key={i}>
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Open photo ${i + 1} of ${items.length}${item.image.alt ? `: ${item.image.alt}` : ""}`}
              className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg bg-mist"
            >
              <Media
                image={item.image}
                sizes="(min-width:768px) 33vw, 50vw"
                className="transition duration-500 hover:scale-[1.03]"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={ref}
        aria-label="Photo gallery"
        onCancel={(e) => {
          e.preventDefault();
          setIndex(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        onClick={(e) => {
          if (e.target === ref.current) setIndex(null);
        }}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-transparent p-4 text-white backdrop:bg-black/90 md:p-10"
      >
        {current ? (
          <figure className="pointer-events-none flex h-full flex-col items-center justify-center gap-3">
            <Media
              key={current.image.url}
              image={current.image}
              sizes="100vw"
              priority
              className="pointer-events-auto min-h-0 w-auto! max-w-full flex-1 object-contain"
            />
            <figcaption className="text-center text-sm text-white/80">
              {current.caption ? (
                <span className="block">{current.caption}</span>
              ) : null}
              {items.length > 1 ? (
                <span className="text-xs text-white/60">
                  {index! + 1} of {items.length}
                </span>
              ) : null}
            </figcaption>
          </figure>
        ) : null}
        <button
          type="button"
          onClick={() => setIndex(null)}
          aria-label="Close"
          className="absolute right-4 top-4 z-10 grid size-11 place-items-center rounded-full bg-black/50 text-white hover:bg-black/80"
        >
          <X className="size-5" />
        </button>
        {items.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className={`${arrow} left-4`}
            >
              <ChevronLeft className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next photo"
              className={`${arrow} right-4`}
            >
              <ChevronRight className="size-5" />
            </button>
          </>
        ) : null}
      </dialog>
    </>
  );
}
