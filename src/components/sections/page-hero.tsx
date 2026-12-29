import type { Hero } from "@/lib/api/schemas";
import { cn } from "@/lib/utils";
import { Media } from "@/components/ui/media";
import { SmartLink } from "@/components/ui/smart-link";
import { buttonClass } from "@/components/ui/button";
import { Heading } from "@/components/ui/primitives";
import { HeroBackdrop, HeroContent, HeroItem, HeroTitle } from "@/components/ui/hero-motion";
import { HeroDots, HeroSlides, HeroSlideshow } from "./hero-slideshow";

/**
 * Dark photographic hero used at the top of every page. It slides up under the
 * translucent sticky header (the -mt / pt pair), as in the designs.
 */
export function PageHero({
  hero,
  size = "md",
  children,
  top,
  imageClassName,
}: {
  hero: Hero;
  size?: "lg" | "md";
  children?: React.ReactNode;
  top?: React.ReactNode;
  /** Classes for the background photo, e.g. `object-top` to control the crop. */
  imageClassName?: string;
}) {
  // Prefer the CMS image array as saved; fall back to the legacy single image.
  const seen = new Set<string>();
  const source = hero.images?.length ? hero.images : hero.image ? [hero.image] : [];
  const images = source.filter((img): img is NonNullable<typeof img> => {
    if (!img?.url || seen.has(img.url)) return false;
    seen.add(img.url);
    return true;
  });

  return (
    <HeroSlideshow count={images.length}>
    <section data-header-theme="dark" className={cn("relative -mt-[var(--header-h)] overflow-hidden bg-ink text-white", size === "lg" ? "min-h-[600px] md:min-h-[666px]" : "min-h-[500px] md:min-h-[601px]")}>
      <HeroBackdrop className="absolute inset-0">
        {images.length > 1 ? (
          <HeroSlides images={images} imageClassName={imageClassName} />
        ) : images[0] ? (
          <Media image={images[0]} priority sizes="100vw" className={imageClassName} />
        ) : (
          <div className="size-full bg-[radial-gradient(ellipse_at_70%_30%,#3a3a3a_0%,#141414_45%,#000_80%)]" aria-hidden />
        )}
        {/* Figma overlay: 50% black plus a left-to-right fade from 80% black behind the copy. */}
        <div className="absolute inset-0 bg-black/50" aria-hidden />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.8)_0.66%,rgba(0,0,0,0)_100%)]" aria-hidden />
      </HeroBackdrop>

      <div className={cn("container-site relative flex flex-col justify-center pt-[var(--header-h)] max-md:px-4", size === "lg" ? "min-h-[600px] md:min-h-[666px]" : "min-h-[500px] md:min-h-[601px]")}>
        <HeroContent className="max-w-[776px] py-8 md:py-16">
          {top ? <HeroItem className="mb-3 text-[13px] text-white/85">{top}</HeroItem> : null}
          <Heading as="h1" size="display" reveal={false}>
            <HeroTitle text={hero.title} />
          </Heading>
          {hero.subtitle ? (
            <HeroItem>
              <p className="mt-1 text-sm leading-7 text-mist md:mt-5 md:text-xl md:leading-9">{hero.subtitle}</p>
            </HeroItem>
          ) : null}
          <HeroItem>
            <HeroDots className="mt-5" />
          </HeroItem>
          {children ? <HeroItem>{children}</HeroItem> : null}
          {hero.primaryCta || hero.secondaryCta ? (
            <HeroItem className="mt-5 flex flex-col gap-3 md:flex-row md:flex-wrap">
              {hero.primaryCta ? <SmartLink link={hero.primaryCta} className={buttonClass("light")} /> : null}
              {hero.secondaryCta ? <SmartLink link={hero.secondaryCta} className={buttonClass("ghostDark")} /> : null}
            </HeroItem>
          ) : null}
        </HeroContent>
      </div>
    </section>
    </HeroSlideshow>
  );
}

/** Compact dark header for detail pages (attorney, practice area, article). */
export function DetailHero({ eyebrow, title, children }: { eyebrow?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <section data-header-theme="dark" className="relative -mt-[var(--header-h)] overflow-hidden bg-ink pt-[var(--header-h)] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_0%,#2a2a2a_0%,#000_60%)]" aria-hidden />
      <HeroContent className="container-site relative py-16 md:py-20">
        {eyebrow ? <HeroItem className="mb-4 text-sm text-white/70">{eyebrow}</HeroItem> : null}
        <Heading as="h1" size="display" reveal={false} className="max-w-4xl normal-case">
          <HeroTitle text={title} />
        </Heading>
        {children ? <HeroItem>{children}</HeroItem> : null}
      </HeroContent>
    </section>
  );
}
