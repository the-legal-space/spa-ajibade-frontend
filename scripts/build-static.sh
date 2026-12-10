#!/usr/bin/env bash
# Static export of the site for plain hosting (public_html), with no Node process at the domain root.
#
#   NEXT_PUBLIC_API_BASE_URL=https://spaaco-m9cs.onrender.com/api/v1 \
#   NEXT_PUBLIC_SITE_URL=https://spaajibade.com scripts/build-static.sh
#
# Builds from a temporary copy so the normal server build is never touched. In that copy it:
#   - removes src/app/api (server routes can't be exported; forms need a separately hosted API),
#   - adds generateStaticParams to every dynamic route (all articles, people, practice areas, ...),
#   - swaps in the People and Insights pages from src/static-export, which filter in the browser from
#     /data/people.json and /data/insights.json (built here too), so tabs, sorting, paging and ?author= work,
#   - makes the other pages that read ?query parameters static (they render their default view).
# Output: dist-static/ (upload its contents to public_html) and dist-static.zip.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Same code, same build id (next.config.ts): a rebuild with unchanged content gives identical files.
export STATIC_BUILD_ID="${STATIC_BUILD_ID:-$(git -C "$ROOT" rev-parse --short=12 HEAD 2>/dev/null || date +%s)}"
# A fixed folder, not mktemp: Next.js derives module ids from the absolute path, so a random folder would
# give every build different JavaScript file names and re-upload all of them.
TMP="${STATIC_BUILD_DIR:-/tmp/spa-static-build}"
rm -rf "$TMP" && mkdir -p "$TMP"
trap 'rm -rf "$TMP"' EXIT

rsync -a --exclude node_modules --exclude .next --exclude out --exclude .git --exclude 'dist-static*' --exclude '.env*' "$ROOT/" "$TMP/"
ln -s "$ROOT/node_modules" "$TMP/node_modules"
cd "$TMP"

rm -rf src/app/api "src/app/(site)/forward"  # server-only: API routes and the signed booking-forward page
# The site frame calls connection() to render every request live; a static export renders once at build time.
sed -i.bak -e '/^import { connection } from "next\/server";$/d' -e '/^  await connection();$/d' src/components/layout/site-chrome.tsx && rm src/components/layout/site-chrome.tsx.bak

inject() { # file, key, param name
  printf '\nexport const dynamicParams = false;\nexport async function generateStaticParams() {\n  const { staticParams } = await import("@/lib/static-params");\n  return staticParams.%s();\n}\n' "$2" >> "$1"
}
inject "src/app/(site)/insights/[slug]/page.tsx" insights
inject "src/app/(site)/people/[slug]/page.tsx" people
inject "src/app/(site)/practice-areas/[slug]/page.tsx" practiceAreas
inject "src/app/(site)/careers/[id]/page.tsx" careers
inject "src/app/(site)/recognitions/[slug]/page.tsx" recognitions
inject "src/app/(site)/responsible-business/[slug]/page.tsx" responsibleBusiness
inject "src/app/(site)/[...slug]/page.tsx" extraPages

cp src/static-export/people-page.tsx "src/app/(site)/people/page.tsx"
cp src/static-export/insights-page.tsx "src/app/(site)/insights/page.tsx"
mkdir -p src/app/data/people.json src/app/data/insights.json
cp src/static-export/people-data.ts src/app/data/people.json/route.ts
cp src/static-export/insights-data.ts src/app/data/insights.json/route.ts

for f in discuss responsible-business; do
  printf '\nexport const dynamic = "force-static";\n' >> "src/app/(site)/$f/page.tsx"
done
for f in robots sitemap; do
  printf '\nexport const dynamic = "force-static";\n' >> "src/app/$f.ts"
done

NEXT_OUTPUT=export NEXT_TELEMETRY_DISABLED=1 npx next build

rm -rf "$ROOT/dist-static" && cp -a out "$ROOT/dist-static"
cd "$ROOT/dist-static"
find . -name '.env*' -print -delete
cat > .htaccess <<'HT'
# Static export of spaajibade.com. Old WordPress article URLs are served from /articles/ (kept in public_html).
Options -MultiViews
DirectorySlash On
ErrorDocument 404 /404.html
RewriteEngine On
# Next.js loads /<page>/index.txt in the background when a link is clicked. If that load fails, or comes from a
# newer build than the open page (every deploy is a new build), it opens that same address in the browser,
# which shows the raw data file.
# A browser opening it (no RSC header) is sent to the page itself; the query string (filters) is kept.
RewriteCond %{HTTP:RSC} !^1$
RewriteRule ^(.*/)?index\.txt$ /$1 [R=302,L]
# Old WordPress booking page (still a Google sitelink) -> Discuss a Mandate
RewriteRule ^book(/.*)?$ /discuss/ [R=301,L]
RewriteCond %{DOCUMENT_ROOT}/articles/$1-$2-$3-$4.html -f
RewriteRule ^([0-9]{4})/([0-9]{2})/([0-9]{2})/([^/]+)/?$ /articles/$1-$2-$3-$4.html [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^[0-9]{4}/[0-9]{2}/[0-9]{2}/[^/]+/?$ /articles/? [R=302,L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(tag|category|author)(/.*)?$ /articles/? [R=302,L]
<IfModule mod_headers.c>
  Header always set Strict-Transport-Security "max-age=63072000"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "DENY"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>
<IfModule mime_module>
  AddHandler application/x-httpd-alt-php74___lsphp .php .php7 .phtml
</IfModule>
HT
cd "$ROOT" && rm -f dist-static.zip && (cd dist-static && zip -qr ../dist-static.zip .)
echo "Done: dist-static/ ($(find dist-static -type f | wc -l | tr -d ' ') files), dist-static.zip"
