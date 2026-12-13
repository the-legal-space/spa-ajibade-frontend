"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import type { ApiImage } from "@/lib/api/schemas";
import { cn } from "@/lib/utils";
import { Media } from "@/components/ui/media";

export function toEmbedUrl(url: string) {
  try {
    const u = new URL(url);
    if (u.hostname.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") ?? u.pathname.split("/").pop();
      if (id) return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    }
    if (u.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?autoplay=1&rel=0`;
    // Social posts (Responsible Business stories, A13) have no autoplay: the visitor presses play in the post itself.
    const social = /^(?:www\.|m\.)?(instagram|linkedin|facebook)\.com$/.exec(u.hostname)?.[1];
    if (social === "instagram") {
      const post = /\/(p|reel|tv)\/([\w-]+)/.exec(u.pathname);
      if (post) return `https://www.instagram.com/${post[1]}/${post[2]}/embed`;
    }
    if (social === "linkedin") {
      const post = /urn:li:(\w+):(\d+)/.exec(decodeURIComponent(u.pathname)) ?? /-(activity|ugcPost|share)-(\d+)/.exec(u.pathname);
      if (post) return `https://www.linkedin.com/embed/feed/update/urn:li:${post[1]}:${post[2]}`;
    }
    if (social === "facebook") return `https://www.facebook.com/plugins/video.php?show_text=false&href=${encodeURIComponent(url)}`;
    if (u.hostname.endsWith("vimeo.com")) return `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}?autoplay=1`;
  } catch {
    /* not a URL */
  }
  return null;
}

/** Click-to-load video: no third-party player (or its cookies) until the visitor asks for it. */
export function VideoEmbed({ url, title, poster }: { url: string; title: string; poster?: ApiImage | null }) {
  const [playing, setPlaying] = useState(false);
  const embed = toEmbedUrl(url);
  // A web page the site can't embed (a share link, a private post) opens in a new tab instead.
  if (!embed && !/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm underline underline-offset-4 hover:opacity-75">
        <Play className="size-4" aria-hidden /> Watch: {title}
      </a>
    );
  }
  const portrait = /instagram\.com|linkedin\.com/.test(embed ?? "");
  return (
    <div className={cn("relative overflow-hidden rounded-xl bg-ink", portrait && playing ? "aspect-[4/5] max-w-md" : "aspect-video")}>
      {playing ? (
        embed ? (
          <iframe src={embed} title={title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="size-full" />
        ) : (
          <video src={url} controls autoPlay className="size-full" />
        )
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0" aria-label={`Play video: ${title}`}>
          <Media image={poster} placeholder="dark" sizes="100vw" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-20 place-items-center rounded-full bg-white/30 backdrop-blur transition group-hover:scale-105">
              <Play className="size-8 fill-white text-white" />
            </span>
          </span>
        </button>
      )}
    </div>
  );
}
