import "server-only";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { resolveRedirect } from "@/lib/api/endpoints";

/**
 * Call instead of `notFound()` (A12): an old WordPress link, a renamed page or an archived area may have a
 * redirect in the CMS. A 301 is sent as a permanent redirect and a 302 as a temporary one (Next.js answers
 * these with 308 and 307, which search engines treat the same way). The static export has no server to ask
 * at request time; its 404 page checks from the browser instead (components/layout/redirect-check.tsx).
 */
export async function notFoundUnlessRedirected(path: string): Promise<never> {
  if (process.env.NEXT_OUTPUT !== "export") {
    const target = await resolveRedirect(path);
    if (target && normalise(target.to) !== normalise(path)) {
      if (target.type === 301) permanentRedirect(target.to);
      redirect(target.to);
    }
  }
  notFound();
}

const normalise = (p: string) => p.replace(/\/+$/, "").toLowerCase() || "/";
