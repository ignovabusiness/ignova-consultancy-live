# Ignova Consultancy Website

The Consultancy Website (DEC-387 to DEC-390): a static site about Ignova's IT Service Management consultancy, with
the blog **Ignova Insights** edited in Decap CMS. It is built from the Founder's approved round 5 mock-ups.

It stands alone. It has its own packages, configuration, lint and tests, and it imports nothing from the rest of the
repository (`npm run lint` checks this), so the folder can be moved into its own repository unchanged.

## Commands (run inside this folder)

| Command | What it does |
|---|---|
| `npm ci` | Installs this folder's own packages |
| `npm run dev` | Development server on port 3960 |
| `npm run build` | The static site, written to `out/` |
| `npm run serve` | Serves `out/` on port 3961, for checking pages locally |
| `npm run lint` | The separation check, then ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests (Vitest) |

## Hosting

The build is plain files in `out/`, so any static host can serve it (DEC-390: the host is not decided). Nothing in
the site needs a server, except the blog editor's sign-in helper: two Cloudflare Pages Functions in `functions/api/decap/`,
with their logic in `functions/_lib/decap-oauth.ts`. Their settings are `GITHUB_CLIENT_ID`, `SITE_ORIGIN` and the secret
`GITHUB_CLIENT_SECRET` (see `.dev.vars.example`).

The site is not indexed until launch: `robots` in `app/layout.tsx` is switched on as a launch step.

## Content

Articles, categories and author profiles live in `content/`, and their pictures in `public/insights/` and
`public/authors/`. The Founder edits them in the blog editor, which saves each change as a commit whose message
starts "Website editor:". Real personal details are never added by the team: the profile ships with placeholders.

## The blog editor

`npm run build` also puts the editor (Decap CMS, pinned in `package.json`) into `out/admin/`, with `admin/config.template.yml`
filled from `NEXT_PUBLIC_SITE_URL`, `DECAP_REPO`, `DECAP_BRANCH` and `DECAP_CONTENT_ROOT` (see `scripts/copy-admin.mjs`;
with none set, the editor commits to `ignovabusiness/ignova-consultancy`, `main`, at the repository root). It runs in simple mode: no editorial workflow.
Its security headers are in `public/_headers`; `npm run serve` applies them locally the way Cloudflare Pages does.

## Fonts

Manrope (SIL Open Font License 1.1) is served from `app/fonts/`, so no font service is used.
