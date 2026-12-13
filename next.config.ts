import type { NextConfig } from "next";

const apiOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://spaaco-m9cs.onrender.com/api/v1").origin;
  } catch {
    return "https://spaaco-m9cs.onrender.com";
  }
})();

// The booking mail endpoint may live on another host when the front end is deployed statically.
const mailOrigin = (() => {
  try {
    const u = process.env.NEXT_PUBLIC_MAIL_API_URL;
    return u && /^https?:\/\//.test(u) ? new URL(u).origin : "";
  } catch {
    return "";
  }
})();

const isDev = process.env.NODE_ENV !== "production";

// Images come from the API as absolute URLs on a storage host we do not know yet,
// so img-src allows https broadly. Tighten it once the media host is fixed.
// In development Next.js needs eval (fast refresh) and a websocket (hot reload); without
// them the browser blocks all client JavaScript and nothing on the page is clickable.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self'",
  `connect-src 'self' ${apiOrigin}${mailOrigin ? ` ${mailOrigin}` : ""}${isDev ? " ws: wss:" : ""}`,
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://www.instagram.com https://www.linkedin.com https://www.facebook.com https://www.google.com https://challenges.cloudflare.com",
  "media-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // No includeSubDomains/preload: other subdomains (luncheon, Microsoft's autodiscover) aren't ours to force onto HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

// A static export can't send headers; they move to .htaccess (scripts/build-static.sh writes them there).
const securityHeadersConfig = async () => [{ source: "/:path*", headers: securityHeaders }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // NEXT_OUTPUT=export is the static build for plain hosting (scripts/build-static.sh); headers then go in .htaccess.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : process.env.NEXT_OUTPUT === "export" ? "export" : undefined,
  // Static export: a page may wait out the CMS rate limit (300 requests a minute) and /data/insights.json reads every
  // article, so allow longer than the default 60 seconds per page.
  ...(process.env.NEXT_OUTPUT === "export" ? { trailingSlash: true, images: { unoptimized: true }, staticPageGenerationTimeout: 600 } : {}),
  // The static export is rebuilt every 20 minutes. A random build id would change every page on every run, so each
  // deploy would re-upload the whole site and send open pages to a full reload on their next click. Tied to the
  // commit (scripts/build-static.sh), unchanged content builds to identical files and only real changes upload.
  ...(process.env.NEXT_OUTPUT === "export" && process.env.STATIC_BUILD_ID
    ? { generateBuildId: async () => process.env.STATIC_BUILD_ID! }
    : {}),
  // Keep nodemailer as a real package in the standalone build, so the cPanel preflight check can load it.
  serverExternalPackages: ["nodemailer"],
  ...(process.env.NEXT_OUTPUT === "export" ? {} : { headers: securityHeadersConfig }),
};

export default nextConfig;
