/**
 * The database can hold entries that are not ready to publish: a row typed into
 * the dashboard, or one the hourly job found and nobody has finished yet. The
 * site is built from content/skills.json, so drop anything that does not satisfy
 * the published schema instead of letting one thin row break the whole build.
 * Dropped rows are named in the build log so they can be finished and published.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { skillSchema } from '../src/lib/schema';

const path = 'content/skills.json';
const rows: unknown[] = JSON.parse(readFileSync(path, 'utf8'));

const kept: unknown[] = [];
const dropped: { id: string; reason: string }[] = [];

for (const row of rows) {
    const parsed = skillSchema.safeParse(row);
    if (parsed.success) {
        kept.push(parsed.data);
    } else {
        const first = parsed.error.issues[0];
        const id = typeof (row as { id?: unknown }).id === 'string' ? (row as { id: string }).id : '(no id)';
        dropped.push({ id, reason: `${first.path.join('.') || 'row'}: ${first.message}` });
    }
}

writeFileSync(path, `${JSON.stringify(kept, null, 2)}\n`);

console.log(`filter: kept ${kept.length} of ${rows.length} entries`);
for (const d of dropped) console.log(`  held back ${d.id} - ${d.reason}`);

// A comparison points at entries by id, so holding an entry back has to hold back
// the pairs that mention it. A group that falls below two members is dropped whole.
const comparisonPath = 'content/comparisons.json';
const comparisons: {
    group: string;
    members: string[];
    pairs: { a: string; b: string; use_a_when: string; use_b_when: string }[];
    verdict: string;
}[] = JSON.parse(readFileSync(comparisonPath, 'utf8'));

const liveIds = new Set((kept as { id: string }[]).map((s) => s.id));
const keptComparisons = [];

for (const c of comparisons) {
    const members = c.members.filter((m) => liveIds.has(m));
    const pairs = c.pairs.filter((p) => liveIds.has(p.a) && liveIds.has(p.b));
    if (members.length < 2 || pairs.length === 0) {
        console.log(`  dropped comparison ${c.group} - it points at entries that are not published`);
        continue;
    }
    if (members.length !== c.members.length || pairs.length !== c.pairs.length) {
        console.log(`  trimmed comparison ${c.group} to ${members.length} members, ${pairs.length} pairs`);
    }
    keptComparisons.push({ ...c, members, pairs });
}

writeFileSync(comparisonPath, `${JSON.stringify(keptComparisons, null, 2)}\n`);
console.log(`filter: kept ${keptComparisons.length} of ${comparisons.length} comparison groups`);

// A public read-only copy of the catalogue, so anything can build on it without
// scraping the pages: /api/skills.json ships with the site on every deploy.
const api = (kept as {
    id: string;
    name: string;
    author: string;
    category: string;
    one_liner: string;
    install: string;
    links: Record<string, string>;
    popularity: Record<string, unknown>;
    trend: Record<string, unknown>;
    license?: { spdx: string | null } | null;
}[]).map((s) => ({
    id: s.id,
    name: s.name,
    author: s.author,
    category: s.category,
    one_liner: s.one_liner,
    install: s.install,
    repo: s.links?.repo ?? null,
    skill_page: s.links?.skill_page ?? null,
    installs: s.popularity?.installs ?? null,
    installs_checked_on: s.popularity?.checked_on ?? null,
    popularity_source: s.popularity?.source ?? null,
    trend: s.trend?.direction ?? null,
    licence: s.license ? (s.license.spdx ?? 'all rights reserved') : null,
    // The site is served from a subpath, so the page URL has to carry it.
    url: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/skills/${s.id}/`,
}));

// A fresh checkout has no public/api directory, and the file itself is generated.
mkdirSync('public/api', { recursive: true });
writeFileSync(
    'public/api/skills.json',
    `${JSON.stringify({ generated_at: new Date().toISOString(), count: api.length, skills: api }, null, 2)}\n`,
);
console.log(`api: wrote public/api/skills.json with ${api.length} entries`);
