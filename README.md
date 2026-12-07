# SkillAtlas

A catalogue of installable agent skills: what each one does, how to install it, what the numbers behind it actually say, and when to pick it over the skill it overlaps with.

I built it because install counts stopped answering the question I had. A skill can sit at four million installs by being bundled into a popular starter kit, and an independent blind test of 574 popular skills (skilldemo.ai, read 2026-12-07) found that 102 beat the no-skill baseline while 319 did not. Popularity is a distribution signal, not a quality one, so every entry here carries several separate numbers, each with its source and the date it was read.

Live site: <https://ahmed-esam-llmdev26.github.io/skillatlas/>

![The catalogue](docs/screens/catalogue.png)

## What is in it

21 entries across 11 categories, and five comparison groups where two or more skills overlap.

![A skill page](docs/screens/skill-page.png)

Each entry answers the same questions in the same order: what it is, when to use it, the install command, the install and star numbers with a source, the licence as the repository actually declares it, verbatim opinions with permalinks, and the blind-test result when one exists for that skill. Missing information is printed as missing. A repository with no licence file renders as "all rights reserved", because that is the legal default and not because someone forgot the field.

![Compare](docs/screens/compare.png)

Comparisons are two-sided on purpose. Every pair has a line for when the first wins and a line for when the second does, and validation rejects a pair that only argues one way. If a skill is not better than the one next to it at anything, it should not be in the catalogue.

The dashboard is how entries get in and out. It signs in, holds the discovery queue, and edits everything on the site without touching the JSON by hand.

![The dashboard](docs/screens/admin.png)

## How it is built

The site is a Next.js 15 app-router project exported as static files and published to GitHub Pages by a workflow on every push to `main`. There is no server at runtime.

Supabase Postgres holds the entries, the comparison groups, the categories, the gallery and an audit log. The browser never reads content from the database. A build-time script (`scripts/sync-from-supabase.mjs`) pulls the published rows into `content/*.json`, validation runs over them, and the pages render from those files. Every published change is therefore a diff in the build log rather than a live edit nobody can trace.

The dashboard at `/admin/` is the exception. It talks to Supabase directly with a signed-in account, under row-level policies that let the authenticated role write and let the anonymous role insert a pending row and read published ones. That is the whole trust model: the key that ships in the public repository can add a candidate and cannot publish, read drafts, edit or delete.

Three scripts keep the catalogue current:

- `scripts/discover.mjs` runs hourly on GitHub Actions. It reads the public skill directory, drops anything under 50,000 installs, and queues at most three new candidates an hour as pending rows. The catalogue holds 21 skills and the directory lists 19,850 it does not, so the job is a trickle by design.
- `scripts/health.mjs` reads each entry's own repository once per build and records whether it is archived, whether the licence changed, when it last took a commit, and its star count. An archived repository or a year without a commit marks the entry unmaintained at the top of its page. A repository that cannot be read is recorded as unknown, never as healthy.
- `scripts/gallery.mjs` pulls published builds whose builder gave permission.

The build fails on bad content. `scripts/validate.ts` checks the schema, the cross-references and the two-sided comparison rule, so an incomplete entry cannot reach the site.

## The public API

Three read-only JSON feeds, regenerated on every build:

- `/api/skills.json`: every published entry.
- `/api/health.json`: the repository health report.
- `/api/gallery.json`: published builds.

There is no write endpoint. The submission queue is write-only from outside: the anonymous key can insert a row into `public.skills` or `public.builds` with `status = 'pending'` and nothing else. Row-level security rejects an insert that arrives already published, the anonymous role cannot read pending rows, and it cannot update or delete anything. I checked both directions with real requests: a pending insert returns 201, and the same insert with `published` returns 401.

## Where it is thin

The blind test is the reason the site exists, and it is the first thing I would attack about it. skilldemo.ai tested 574 popular skills and found 102 that beat a no-skill baseline. The per-skill results quoted here come from that one source, not from tests I ran, and an entry with no result says so instead of guessing.

Install counts are the weakest number on the page. The directories that publish them take open submissions, the weekly deltas are reported by third parties, and a skill bundled into a popular starter kit inherits installs it did not earn. They stay on the page because they are the only distribution data that exists, weighted alongside stars, licence and quality checks rather than deciding anything alone.

The catalogue is 21 entries against roughly 19,850 in the directory. It is a curated first batch, not a mirror, which is what the "where the catalogue is thin" panel on the front page is there to keep visible.

Two gaps in the build itself: the gallery takes a screenshot URL rather than an upload, and the site only changes when a build runs, so a dashboard edit needs a push or a manual workflow run before it appears.

## Built with the skills it catalogues

The site was designed with four of the entries: `frontend-design` (anthropics) for the visual direction, `ui-ux-pro-max` (nextlevelbuilder) for the palette, type and UX checks, `web-design-guidelines` (vercel-labs) for the interface audit, and `animation-vocabulary` (emilkowalski) for naming the motion. The first version was the usual dark card grid. Running the audit against it is why it was rebuilt as a printed field guide: paper ground, ink text, one signal colour, ruled rows instead of cards.

## Running it

```
npm install
npm run dev        # local
npm run sync       # pull published rows from Supabase
npm run filter     # hold back entries that would break the build
npm run health     # read each entry's repository
npm run gallery    # pull published builds
npm run validate   # schema and cross-reference checks
npm run test       # vitest
npm run build      # static export to out/
```

`sync`, `health` and `gallery` need `SUPABASE_URL` and `SUPABASE_ANON_KEY`; `health` also takes a `GITHUB_TOKEN` if you have one, to lift the 60-request hourly limit.

## Sources

Install counts and weekly deltas: linkly.ai and openskills.app, read 2026-12-07. Registry: skills.sh. Licence: the GitHub licence API. Blind test: skilldemo.ai, read 2026-12-07. Quality: skillland validator, Agent Trust Hub, Socket and Snyk audit badges where a repository carries one. Every number on the site names its source and read date on `/sources`.
