import { SITE_NAME, siteDefaults } from "@/lib/seo";
import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Source_Serif_4 } from "next/font/google";
import { getSite } from "@/lib/api/endpoints";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

// Load Fraunces as a true variable font including the optical-size axis, so large headings use
// Fraunces' display cut (high contrast, larger letterforms) exactly as drawn in the Figma.
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  variable: "--font-fraunces",
  display: "swap",
});
const sourceSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-source-serif",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite().catch(() => null);
  const defaults = await siteDefaults();
  // The favicon set in Site settings (A3), else the site's own files.
  const icons = defaults.favicon ? { icon: defaults.favicon, apple: defaults.favicon } : { icon: "/favicon.ico", apple: "/apple-touch-icon.png" };
  if (!site) return { metadataBase: new URL(SITE_URL), icons };
  const name = site.settings.firmName;
  const { title, description, image } = defaults;
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: title,
      template: `%s | ${name}`,
    },
    description,
    applicationName: name,
    icons,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      url: "/",
      locale: "en_NG",
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", images: [image.url] },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en-NG"
      className={`${fraunces.variable} ${inter.variable} ${sourceSerif.variable}`}
    >
      <body suppressHydrationWarning>
        <a
          href="#main"
          className="sr-only z-[100] rounded bg-white px-4 py-2 text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        {/* Scroll-reveal content starts hidden for the animation; without JS it must still show. */}
        <noscript>
          <style>{`[style*="opacity: 0"]{opacity:1!important;transform:none!important}.word-inner{transform:none!important}[style*="clip-path"]{clip-path:none!important}`}</style>
        </noscript>
        {children}
      </body>
    </html>
  );
}
