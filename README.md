# SkillAtlas

A catalogue of installable AI agent skills: what each one does, how to install it, how popular it really is, and when to pick it over the skill it overlaps with.

Built because the skills ecosystem grew past the point where install counts tell you anything useful. A skill with 4 million installs can be a default on-ramp rather than a good tool, and an independent blind test of 574 popular skills found 319 that did not beat a no-skill baseline. Every entry here carries several signals and a source for each one.

## What is in it

- **21 entries across 11 categories.** Discovery, planning, dev quality, design, frontend, data, documents, automation, video, cost, meta.
- **Five comparison groups** with head-to-head rules: use this when, use that when, for every pair.
- **Screenshots and verbatim opinions** for most entries, with permalinks. Where nothing could be found, the entry says so instead of filling the space.
- **Per-entry licence** read from the GitHub licence API. Repositories with no licence file render as all rights reserved, which is the legal default.

## Ranking

`importanceScore` in `src/lib/rank.ts` is a 0-100 number from log installs, log repo stars and the number of quality checks recorded. Weekly movement is a separate axis, shown as installs this week and a percentage when the registry reported one. Popularity is never presented as a quality claim.

## Built with the skills it catalogues

The site itself was designed with four of the skills in the catalogue: `frontend-design` (anthropics) for the visual direction, `ui-ux-pro-max` (nextlevelbuilder) for the palette, type and UX checks, `web-design-guidelines` (vercel-labs) for the interface audit, and `animation-vocabulary` (emilkowalski) for naming the motion. The first version was the generic dark-card look; running the audit against it was the reason it was rebuilt as a printed field guide: paper ground, ink text, one signal colour, ruled rows instead of cards.

## Stack

Next.js 15 (app router, static export), React 19, TypeScript strict, Tailwind, Zod, Vitest.

```
npm install
npm run dev        # local
npm run validate   # schema + cross-reference checks
npm run test       # vitest
npm run build      # static export to out/
npm run ingest     # refresh repo stars from the GitHub API (--write to save)
```

## Content

`content/skills.json` is the single source. It is validated at import time by `src/lib/schema.ts`, so a bad entry fails the build rather than shipping. `scripts/ingest.mjs` only touches star counts and never overwrites hand-written fields.

## Sources

Install counts and weekly deltas: linkly.ai and openskills.app, read 2026-12-07. Registry: skills.sh. Licence: GitHub licence API. Quality: skillland validator, Agent Trust Hub, Socket and Snyk audit badges where present. Every number on the site carries its source and read date on `/sources`.

## API

Three read-only JSON feeds, regenerated on every build:

- `/api/skills.json` — every published entry, the same data the pages render.
- `/api/health.json` — the per-repository health report (archived, licence, last commit, stars).
- `/api/gallery.json` — published builds from the gallery, permission-granted only.

There is no write API. The submission queue is write-only from the public side: anyone holding the
anon key can insert a row into `public.builds` or `public.skills` with `status = 'pending'` and
nothing else. Row-level security rejects any insert that tries to arrive already published, and the
anon role cannot read pending rows or delete anything. A moderator publishes from the dashboard.

## Health checks

`npm run health` reads each entry's own repository once per build and records what it finds in
`content/health.json`. An archived or disabled repository, a licence that changed away from the one
the entry recorded, or a year without a commit marks the entry unmaintained; the page says so at the
top of the entry instead of presenting a dead project as a live one. A repository that cannot be read
is recorded as unknown, never as healthy.

## Gallery

`npm run gallery` pulls published builds from `public.builds` into `content/gallery.json` and
`public/api/gallery.json`. A build only renders when its builder gave permission, and the page says
who built it and whether it came from the skill's author or someone else.
