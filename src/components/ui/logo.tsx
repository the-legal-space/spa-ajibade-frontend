import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Official SPA Ajibade & Co. wordmark, exported from the Figma "Brand" frame
 * (public/brand/logo.png, white on transparent, 2x for retina).
 * The artwork is white, so the dark tone inverts it to pure black (--color-ink).
 * firmName is kept for the alt text; descriptor is baked into the artwork.
 */
export function Logo({
  firmName,
  className,
  tone = "light",
  src,
}: {
  firmName: string;
  descriptor?: string;
  className?: string;
  tone?: "light" | "dark";
  /** The logo set in Site settings (A3); null keeps the artwork above. */
  src?: string | null;
}) {
  if (src) {
    // A transparent logo of any colour is drawn in one tone, like the artwork above: white over dark, black over
    // light. A JPEG has a solid background, which that would turn into a plain box, so it shows as it is.
    const isJpeg = /\.jpe?g(\?|$)/i.test(src);
    const oneTone = tone === "dark" ? "brightness-0" : "brightness-0 invert";
    return <img src={src} alt={firmName} className={cn("h-[30px] w-auto shrink-0 object-contain", !isJpeg && oneTone, className)} />;
  }
  return (
    <Image
      src="/brand/logo.png"
      alt={firmName}
      width={205}
      height={30}
      priority
      className={cn("h-[30px] w-auto shrink-0", tone === "dark" && "invert", className)}
    />
  );
}
