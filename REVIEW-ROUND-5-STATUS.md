# Admin Review Round 5 - Status (branch `dev`)

Reviewed/fixed on 2026-12-29 against the "SPA AJIBADE ADMIN - FOR THE DEVELOPERS" findings.

## Fixed in this repo

- **Home carousel / hero images** (`src/app/(site)/page.tsx`, `src/components/sections/page-hero.tsx`)
  - Removed the temporary hardcoded second slide (`TEMPORARY_HOME_HERO_SECOND_SLIDE`) and the `slice(1)` that dropped the first CMS image.
  - Hero images now come from CMS hero images (or the single hero image) in saved order; Figma hero is only the fallback when CMS has no hero image.
  - `PageHero` no longer merges `[hero.image, ...hero.images]` (which could re-add an extra image); it uses the CMS image array/single image as saved.

- **Placeholder text publish warning** (`src/lib/admin/posts.ts`, `src/components/admin/post-editor.tsx`)
  - Added template-placeholder detection for the default `[Opening paragraph: ...]` body.
  - Publishing is blocked until placeholder text is replaced.
  - The publish review dialog also lists the placeholder as an issue to fix.

- **Picture names on upload** (`src/components/admin/media.tsx`, `src/components/admin/media-picker.tsx`, `src/lib/admin/data.ts`, `src/lib/admin/media-live.ts`)
  - Media picker uploads (editor fields) prompt for a file name/alt text.
  - Media library bulk upload (`/admin/media`) now opens a naming dialog before upload (option 2): each selected file gets an editable name/alt text defaulting to a cleaned filename (`fileTitle()` strips extension and replaces `-`/`_` with spaces). Random-code names like `kmp5a1izmmqfhj6unpu6` are still shown as default text but can/should be renamed before upload.

- **Page history error visibility** (`src/components/admin/page-dialogs.tsx`)
  - History dialog keeps a load-error state for version loading failures (instead of collapsing to a misleading empty state). Version content load errors are also surfaced.

- **Already fixed / present (confirmed)**
  - Article PDF picker uses the file URL (`src/components/admin/media-picker.tsx`).
  - Messages inbox/detail UI is present (`src/components/admin/messages.tsx`, `src/app/admin/messages/view/page.tsx`).
  - Post editor has Version history action wired to versions dialog (`src/components/admin/post-editor.tsx`, `src/components/admin/versions-dialog.tsx`).

## Needs backend / infra / deployment (cannot be fixed safely in this frontend repo)

- **Dev/live separation (urgent)**
  - `spa-ajibade-dev.vercel.app` and `spaajibade.com` currently share the same backend default (`NEXT_PUBLIC_API_BASE_URL`, default `https://spaaco-m9cs.onrender.com/api/v1` in `next.config.ts` / API config).
  - Required outside this repo: separate Render test backend + copied DB, dev Vercel env pointing to test backend, separate Cloudinary/media storage, email redirect/sandbox on test backend, per-role test accounts, and a "refresh test DB from live" process.

- **LLP article picture already on live**
  - Content was published through the shared dev/live backend. Confirm with content owners whether to keep or remove it; removal is a content/admin action on the live backend.

- **Missing pages returning 200 instead of 404**
  - Frontend catch-all already resolves unknown paths to `notFound()` (`src/app/(site)/[...slug]/page.tsx`, `src/lib/redirects.ts`).
  - On static export/plain hosting this can still be served as a 200 HTML response depending on host config. Verify on deployed target; fix may require hosting/static-export route config or backend/edge handling.

- **Link checker saying "Nothing to fix" for a non-existent page**
  - Frontend only displays backend link-check results (`src/lib/admin/data.ts`, `src/lib/admin/media-live.ts`, `src/components/admin/media.tsx`).
  - The checker depends on correct 404 detection for target URLs; backend/checker logic and the 404 deployment issue must be fixed first.

- **Article version history "no history at all" (if still reproducing)**
  - Admin UI has version history for posts/pages. If versions are still missing, backend version records/endpoints for insights need verification.

- **Publish review listing every field**
  - Page/section publish dialogs already pass computed change lists in several flows; some dialogs (e.g. awards/simple publishes) still pass empty/minimal change summaries. A full "only changed fields" diff across all content types needs a shared diff model per record type (follow-up UI work).

## Notes

- I did not run tests/lint/typecheck beyond `npx tsc --noEmit` (passed) because no project test/lint command was confirmed in this pass.
- Do not use the dev admin for real edits until dev backend/storage/email are separated.
