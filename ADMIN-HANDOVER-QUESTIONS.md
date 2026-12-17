# Admin Handover — Remaining Questions / Checks

Updated after Tobi/spec answers (15 Dec 2026). Code checked on `dev` (`84cce51`) plus local fixes.

## Applied now (from decided answers)
- FAQ `showOn` options aligned to spec (`home, about, practice-areas, people, insights, careers, offices, faq, discuss-a-mandate, privacy`; removed Contact/Responsible Business): `src/lib/admin/content.ts`, `src/lib/admin/blocks-live.ts`.
- Announcement bar "Link goes to" uses `LinkInput` (no typed/select link): `src/components/admin/blocks.tsx`.
- Login verify sends only `challengeToken` + `code|backupCode` (no `trustDevice`): `src/lib/admin/api.ts`, `src/components/admin/login-screen.tsx`.
- Admin user shape normalized to accept API `role` (singular) and expose `roles[]` for existing UI: `src/lib/admin/api.ts`; users screen shows `user.role`.
- Demo sign-in covers 2-step challenge/setup + endpoint wrappers for invite/reset/me/2FA/notification-prefs (demo mode only).

## Still needs Tobi/Tade answer
- **Invite/reset URL (blocking section 2):** Which web URL should invite and reset-password emails link to? What token path/query format will be used (so we can build accept-invite/forgot/reset screens)?
- **Resend invite:** No resend endpoint in spec. Can password reset be used for someone who hasn’t accepted their invite yet?
- **Staging/test data (blocking real-API testing):** Is there a staging API or test copy? Until answered, do not write to real API. If testing on real API is unavoidable, prefix test record titles with `TEST`, keep unpublished, delete to Trash after.
- **business_dev role:** Spec contradicts itself. Please confirm `business_dev` maps to which role/permissions from real `GET /admin/auth/me` (and provide reviewer/author/intake test accounts).
- **Move Insights -> Story field mapping:** Spec says redirect/unpublish options exist; which fields are copied by `POST /admin/stories/move-from-insight/{id}`? (confirm from `/docs`/Tade).
- **Pro bono 400 field marking:** UI shows `error.message`/details already. If you want the exact field highlighted, confirm the API error code/details shape for "contains a client name".
- **Public review 863e376:** Who reviews it, and which public pages/flows are in scope?
- **Real-API setup:** Any required setup before testing (bookable lawyers, categories, offices, media assets, notification routing, published content)?

## Implementation clarifications to confirm during QA
- **Route structure (accepted):** Admin pages are under `/admin/responsible-business/...`; API calls use `/admin/content/*` and `/admin/stories/*`.
- **Restore version:** current code posts no body (`POST .../versions/{n}/restore`) — confirm OK for all resources.
- **Publish body:** current code sends `{ at, note }` where used; spec says both optional — confirm `note` is ignored safely where unsupported.
- **Menu/link fields:** menu + announcement now use `LinkInput`; page link-type fields already use `LinkInput`. Confirm there are no remaining typed address fields (top bar/footer/buttons/CTAs/settings links).
- **Contact directory wiring:** editor exists; confirm which pickers/forms must source from it.
- **Part C stays hidden live:** MS365/Google sign-in, AI chats, Teams/Zoom/calendar sync, conflict check/practice-management, SMS/WhatsApp, Post to LinkedIn, integrations Connect flows, newsletter sending/add-to-next/emails-sent count, Excel export, zip export (JSON export only), "Email me when it is live" for story scheduling, nightly backup status.
- **Integrations:** status-only, no Connect actions (OK per spec).
- **Subscribers export:** CSV only (OK per spec).

## Testing still to run (section 4)
- [ ] Open every admin screen in browser, desktop + phone (Chrome/Safari/Firefox desktop; Safari iPhone; Chrome Android; widths 375/768/1280).
- [ ] Sign in to real API and try each screen with a test record (only after staging/test-data answer; prefix TEST, keep unpublished, delete to Trash).
- [ ] Try each role and confirm permission-based visibility.
- [ ] Review public site work in commit `863e376`.

## Environment notes
- Demo mode is on in `next dev` by default; production builds use real API. Set `NEXT_PUBLIC_ADMIN_DEMO=0` in staging/live env for clarity.
- API base default: `https://spaaco-m9cs.onrender.com/api/v1` (`.env.example`). No separate staging/prod URL confirmed.
