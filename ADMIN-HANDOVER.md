# SPA Ajibade admin: handover checklist

Written 14 December 2026, for Dada.

- **Repo:** the-legal-space/spa-ajibade-frontend, branch `dev`. Admin PRs go into `dev`, never `main`, until go-live.
- **Reference:** Tade's PDF "SPA Ajibade API - frontend guide (12 December 2026)". Part B is the admin. If the guide and the API's OpenAPI spec disagree, follow the spec.
- **Get the latest first:** if `git log` on `dev` doesn't show "Admin: one page editor for every page", the newest work hasn't been pushed yet. Ask for it before you start.
- **API:** https://spaaco-m9cs.onrender.com/api/v1
- **Admin:** `/admin`. With `next dev` it runs on sample data. Set `NEXT_PUBLIC_ADMIN_DEMO` to override that.

## How far it has been checked

- Types and lint pass.
- The requests for every "Done" item below were checked against the OpenAPI spec with a fake server. They match.
- **Nothing has been tested signed in to the real API.**
- In the browser, with sample data, only these were opened: the posts list, one post and its approve box, Home's page editor and its "Add a section" box, the people list and its "Add person" box, and the legal pages list.

## Done

- [x] **Bookings, messages, booking settings** (B5)
- [x] **Media:** folders, tags, replace, upload several files, bulk delete, broken links report
- [x] **Settings:** notifications, privacy, export, integrations, the bell, Trash, subscribers
- [x] **Users and roles:** one role per user, custom roles, deactivate and hand over drafts, activity
- [x] **Insights:** every post type, server search and filters, categories, guest authors, co-authors, bulk changes, calendar
- [x] **Review:** submit, comments, send back, approve, the reviewer lock, duplicate warning, cancel schedule, unpublish with redirect
- [x] **Careers:** roles, HR email, closing dates, applications and CVs
- [x] **Home, About and the other fixed pages:** all sections, slides, pickers, ordered lists, About menu names, added library sections, delete a section
- [x] **Practice areas:** create by name, key contacts, tagged post count, copy, archive with redirect, order
- [x] **Our People:** full profile, leaver flow, groups, order
- [x] **Legal pages:** create, copy a section, tables and clauses, send for approval, send back
- [x] **Custom pages:** templates, menu place, archive with redirect
- [x] **Two people editing one page or post:** the newer copy loads with your changes kept on top

## To do, in this order

### 1. Responsible Business screens (not started)

The page itself can be edited. The content behind it can't yet.

- [ ] Stories: list with filters (cause, partner, year, search) and an editor. `/admin/content/stories`
- [ ] Causes, partners and pro bono: list, add, edit, order. `/admin/content/causes`, `/partners`, `/pro-bono`
- [ ] Tag several stories at once: `POST /admin/stories/tag`, with exactly one of `cause` or `partner`
- [ ] Move posts from Insights: `GET /admin/stories/move-candidates`, `POST /admin/stories/move-from-insight/{id}`
- [ ] Show the API's message when pro bono text contains a client's name (400)

Reuse `FieldList`, `readFields` and `writeFields`, `OrderDialog` and `VersionsDialog`. Build them with `FieldDef` lists like those in `content-live.ts`.

### 2. Sign-in and accounts (on hold, needs the project owner's OK)

The admin still uses the old sign-in contract. An automatic safety check stopped this change, so nothing was applied.

- [ ] Sign-in with the new two-step contract
- [ ] Screens for accepting an invite, and for forgotten and reset passwords
- [ ] My account: profile, password, two-step set-up and backup codes, notification choices
- [ ] Version restore: `restoreVersion` in `src/lib/admin/api.ts` still sends `{ publish: true }`. The new API wants no body

Ask Tade which web address the invite and reset emails link to. The spec doesn't say.

### 3. Shared blocks and smaller gaps

- [ ] Menu editor: replace its typed page list with `LinkInput` (`blocks-site.tsx`)
- [ ] Build an editor for the contact directory. Offices and other pages pick from it, but nothing in the admin can change it
- [ ] Check the system page texts, newsletter texts and where each FAQ shows
- [ ] Awards: add "Awarded to" (a person). It isn't in the admin yet
- [ ] Audit log screen (optional): `GET /admin/audit-logs`
- [ ] Check that every other Part C item is hidden on the live admin (`DESIGN_ONLY` in `features.ts`)

### 4. Testing before go-live

- [ ] Open every admin screen in the browser, on desktop and phone
- [ ] Sign in to the real API and try each screen with a test record
- [ ] Try each role, to see that it only gets its own screens
- [ ] Check the public site work in commit `863e376`. Its author reports it done, but it hasn't been reviewed

## Good to know

- Emails are turned off on the server, so invites, resets and notices won't arrive yet.
- The API has no way to resend an invite.
- Lawyers must be marked bookable in Shared blocks, under Booking, before clients can book them.
- The public Our People page keeps an order fixed in code, so "Change the order" in the admin doesn't move people there yet.
- Draft preview on the public site isn't possible yet. The admin has its own preview instead.

## Where things are

| What | File |
|---|---|
| API requests, sign-in, saving and publishing | `src/lib/admin/api.ts` |
| Field types, reading and writing records | `src/lib/admin/fields.ts` |
| What each page section contains | `src/lib/admin/page-fields.ts` |
| People and practice areas | `src/lib/admin/content-live.ts` |
| Legal and custom pages | `src/lib/admin/more-pages-live.ts` |
| Posts, jobs | `src/lib/admin/posts.ts`, `jobs.ts` |
| Form controls and pickers | `src/components/admin/field-input.tsx` |
| Page editor | `src/components/admin/page-editor.tsx`, `section-editor.tsx` |

House rules: plain readable code, Prettier on new files, no "Co-authored by Claude" lines, and keep the existing admin design.
