"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ApiImage, ButtonLink, HeroCarousel as CarouselOptions, HeroSlide } from "@/lib/api/schemas";
import { cn } from "@/lib/utils";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { CarouselArrow } from "./carousel-arrow";
import { useAutoplay, useSwipe } from "./scroll-rail";

const DEFAULT_OPTIONS: CarouselOptions = { autoplay: true, intervalSeconds: 6, pauseOnHover: true, showArrows: true, showDots: true };

/**
 * The home hero when the CMS has slides (A2): each slide brings its own photo, headline, paragraph and
 * buttons. The API sends only the slides that should show now; the carousel options say how it moves.
 * `fallbackImage` fills a slide the editor left without a photo.
 */
export function HeroCarousel({
  slides,
  options,
  fallbackImage,
}: {
  slides: HeroSlide[];
  options?: CarouselOptions | null;
  fallbackImage: ApiImage;
}) {
  const opts = options ?? DEFAULT_OPTIONS;
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const go = (i: number) => setIndex(((i % count) + count) % count);
  const pause = useAutoplay(() => go(index + 1), {
    delay: Math.max(2, opts.intervalSeconds) * 1000,
    enabled: opts.autoplay && count > 1,
  });
  const swipe = useSwipe(
    () => go(index + 1),
    () => go(index - 1),
  );
  const slide = slides[index] ?? slides[0]!;

  return (
    <section
      data-header-theme="dark"
      aria-roledescription="carousel"
      aria-label="Highlights"
      className="relative -mt-[var(--header-h)] min-h-[600px] overflow-hidden bg-ink text-white md:min-h-[666px]"
      {...(opts.pauseOnHover ? pause : {})}
      {...(count > 1 ? swipe : {})}
    >
      <div className="absolute inset-0">
        {slides.map((s, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            className={cn(
              "absolute inset-0 transition-opacity duration-[1400ms] ease-out motion-reduce:transition-none",
              i === index ? "opacity-100" : "opacity-0",
            )}
          >
            <Media image={s.image ?? fallbackImage} priority={i === 0} sizes="100vw" className="object-top" />
          </div>
        ))}
        {/* Same overlay as every page hero: 50% black plus a left-to-right fade behind the copy. */}
        <div className="absolute inset-0 bg-black/50" aria-hidden />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.8)_0.66%,rgba(0,0,0,0)_100%)]" aria-hidden />
      </div>

      <div className="container-site relative flex min-h-[600px] flex-col justify-center pt-[var(--header-h)] max-md:px-4 md:min-h-[666px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="max-w-[776px] py-8 md:py-16"
            aria-live={opts.autoplay ? "off" : "polite"}
          >
            {index === 0 ? (
              <h1 className="font-serif font-normal capitalize text-balance text-xl leading-[1.4] md:text-[3.25rem] md:leading-[62px]">{slide.headline}</h1>
            ) : (
              <p className="font-serif font-normal capitalize text-balance text-xl leading-[1.4] md:text-[3.25rem] md:leading-[62px]">{slide.headline}</p>
            )}
            {slide.paragraph ? <p className="mt-1 text-sm leading-7 text-mist md:mt-5 md:text-xl md:leading-9">{slide.paragraph}</p> : null}
            {slide.primaryButton || slide.secondaryButton ? (
              <div className="mt-5 flex flex-col gap-3 md:flex-row md:flex-wrap">
                {slide.primaryButton ? <SlideButton link={slide.primaryButton} /> : null}
                {slide.secondaryButton ? <SlideButton link={slide.secondaryButton} /> : null}
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>

        {count > 1 && (opts.showDots || opts.showArrows) ? (
          <div className="flex items-center gap-6 pb-8 md:pb-12">
            {opts.showArrows ? (
              <div className="flex gap-2">
                <CarouselArrow dir="prev" onClick={() => go(index - 1)} label="Previous slide" />
                <CarouselArrow dir="next" onClick={() => go(index + 1)} label="Next slide" />
              </div>
            ) : null}
            {opts.showDots ? (
              <div className="flex h-2 items-center gap-2" role="group" aria-label="Slides">
                {slides.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Show slide ${i + 1} of ${count}`}
                    aria-current={i === index}
                    className="relative grid size-2 place-items-center before:absolute before:-inset-2 before:content-['']"
                  >
                    <span className={cn("block size-2 rounded-full transition-colors duration-500", i === index ? "bg-white" : "bg-white/40 hover:bg-white/70")} />
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** A slide button: `solid` is the white hero button, `outline` the translucent one beside it. */
function SlideButton({ link }: { link: ButtonLink }) {
  return <SmartLink link={link} className={buttonClass(link.style === "outline" ? "ghostDark" : "light")} />;
}
