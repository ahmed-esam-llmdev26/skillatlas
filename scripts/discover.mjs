#!/usr/bin/env node
// Hourly discovery: find skills on skills.sh that the catalogue does not have yet
// and put them in the queue as drafts. Nothing here publishes anything: a row lands
// as `pending`, thin on purpose, and a person finishes it in the dashboard.
//
// Writes with the public anon key, because the queue table grants anon insert of
// rows whose status is 'pending' and nothing else: no secret to keep, and the worst
// a leaked key can do is add a draft a person still has to approve. Without the
// environment it runs in dry-run mode and only prints what it would queue.
import { writeFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const dryRun = process.argv.includes('--dry-run') || !url || !key;
// One place to tune the queue: the catalogue is curated, so the job only offers
// skills people actually install, and it offers them at a rate a person can review.
const MIN_INSTALLS = Number(process.env.DISCOVER_MIN_INSTALLS ?? 50_000);
// Rate, with the arithmetic in the open: a random 300-skill sample of the 20,000 on
// the directory had 7% above the floor, so roughly 1,400 qualify. Three weeks is 504
// hours, and 1,400 / 504 is about 2.8 an hour. Three an hour clears the backlog in
// about three weeks and leaves room for whatever is published meanwhile.
const LIMIT = Number(process.env.DISCOVER_LIMIT ?? 3);

const SITEMAPS = ['https://www.skills.sh/sitemap-skills-1.xml', 'https://www.skills.sh/sitemap-skills-2.xml'];

async function text(target) {
    const res = await fetch(target, { headers: { 'user-agent': 'skillatlas-discovery' } });
    if (!res.ok) throw new Error(`${target}: ${res.status}`);
    return res.text();
}

/** 1.9M / 940.1k / 12,345 as the directory prints them. */
function parseInstalls(raw) {
    const cleaned = raw.replace(/,/g, '').trim();
    const m = cleaned.match(/^([\d.]+)\s*([kKmM])?$/);
    if (!m) return null;
    const n = Number(m[1]);
    if (Number.isNaN(n)) return null;
    const scale = m[2]?.toLowerCase() === 'm' ? 1e6 : m[2]?.toLowerCase() === 'k' ? 1e3 : 1;
    return Math.round(n * scale);
}

function skillUrls(xml) {
    const out = [];
    for (const match of xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
        const loc = match[1];
        const parts = new URL(loc).pathname.split('/').filter(Boolean);
        // /<owner>/<repo>/<skill>
        if (parts.length === 3) out.push({ url: loc, owner: parts[0], repo: parts[1], skill: parts[2] });
    }
    return out;
}

function today() {
    return new Date().toISOString().slice(0, 10);
}

async function existing() {
    if (dryRun) {
        const { readFile } = await import('node:fs/promises');
        const rows = JSON.parse(await readFile('content/skills.json', 'utf8'));
        return new Set(rows.map((r) => r.id));
    }
    const res = await fetch(`${url}/rest/v1/skills?select=id,source_key`, {
        headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`reading skills: ${res.status} ${await res.text()}`);
    const rows = await res.json();
    const known = new Set();
    for (const r of rows) {
        known.add(r.id);
        if (r.source_key) known.add(r.source_key);
    }
    return known;
}

async function pageData(candidate) {
    const html = await text(candidate.url);
    const plain = html
        .replace(/<script[\s\S]*?<\/script>/g, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/\s+/g, ' ');
    const install = plain.match(/npx skills add (\S+)(?: --skill (\S+))?/);
    const installs = plain.match(/([\d.,]+\s*[kKmM]?)\s*(?:installs|Installs)/) ?? plain.match(/\b([\d.,]+\s*[kKmM])\b/);
    return {
        install: install ? `npx skills add ${install[1]}${install[2] ? ` --skill ${install[2]}` : ''}` : null,
        repo: install ? install[1].replace(/\.git$/, '') : null,
        installs: installs ? parseInstalls(installs[1]) : null,
    };
}

const known = await existing();
const candidates = [];
for (const sitemap of SITEMAPS) {
    const xml = await text(sitemap);
    for (const c of skillUrls(xml)) {
        const sourceKey = `${c.owner}/${c.repo}#${c.skill}`;
        if (known.has(c.skill) || known.has(sourceKey)) continue;
        candidates.push({ ...c, sourceKey });
    }
}

console.log(
    `discovery: ${candidates.length} skills on the directory that the catalogue does not have; ` +
        `queueing up to ${LIMIT} of those with at least ${MIN_INSTALLS.toLocaleString('en-US')} installs`,
);

const queued = [];
for (const candidate of candidates) {
    let data;
    try {
        data = await pageData(candidate);
    } catch (err) {
        console.warn(`skip ${candidate.url}: ${err.message}`);
        continue;
    }
    if (!data.install || !data.repo) {
        console.warn(`skip ${candidate.url}: no install command on the page`);
        continue;
    }
    if (data.installs === null || data.installs < MIN_INSTALLS) {
        continue;
    }
    const row = {
        id: candidate.skill,
        name: candidate.skill,
        author: candidate.owner,
        category: 'discovery',
        one_liner: '',
        what_it_is: '',
        use_when: '',
        install: data.install,
        status: 'pending',
        links: { repo: data.repo, skill_page: candidate.url },
        // A row with no readable count stays short of the publish guard until a person fills it.
        popularity: data.installs === null ? { source: candidate.url, checked_on: today() } : { installs: data.installs, source: candidate.url, checked_on: today() },
        trend: { direction: 'steady' },
        license: null,
        media: null,
        opinions: [],
        source_key: candidate.sourceKey,
        provenance: `found by the hourly job on ${today()}`,
    };
    queued.push(row);
    if (queued.length >= LIMIT) break;
}

if (queued.length === 0) {
    console.log('discovery: nothing new to queue');
    process.exit(0);
}

if (dryRun) {
    await writeFile('/tmp/discovery-preview.json', `${JSON.stringify(queued, null, 2)}\n`);
    console.log(`discovery: dry run, would queue ${queued.length}: ${queued.map((r) => r.id).join(', ')}`);
    process.exit(0);
}

// One row at a time: the anon role cannot see drafts it did not write, so it cannot
// pre-check for duplicates either. A 409 means someone already queued that skill.
let queuedCount = 0;
for (const row of queued) {
    const res = await fetch(`${url}/rest/v1/skills`, {
        method: 'POST',
        headers: {
            apikey: key,
            authorization: `Bearer ${key}`,
            'content-type': 'application/json',
            // return=minimal on purpose: the anon role may insert drafts but may not
            // read them back, so asking for the row would be refused by the select policy.
            prefer: 'return=minimal',
        },
        body: JSON.stringify([row]),
    });
    if (res.status === 409) {
        console.log(`  already queued: ${row.id}`);
        continue;
    }
    if (!res.ok) throw new Error(`queueing ${row.id}: ${res.status} ${await res.text()}`);
    queuedCount += 1;
    console.log(`  queued: ${row.id} (${row.popularity.installs?.toLocaleString('en-US') ?? 'no count'} installs)`);
}
console.log(`discovery: queued ${queuedCount} of ${queued.length} candidates for review`);

