#!/usr/bin/env node
// Hourly discovery that publishes on its own.
//
// It reads the public skill directory, keeps candidates above an install floor, and for each one
// takes what the skill's own repository states: the install command from the directory page, the
// stars and licence from the GitHub API, and the name and description from the skill's SKILL.md.
// Nothing is written that a source did not state. No opinions, no blind-test result, no invented
// category text, no number without the page it came from and the date it was read.
//
// Publishing needs the authenticated role, because the public key may only insert drafts. The job
// signs in with SUPABASE_ADMIN_EMAIL and SUPABASE_ADMIN_PASSWORD from the runner's secrets. With no
// credentials it stays in dry-run and writes a preview, so a missing secret fails quietly instead of
// half-publishing.
import { readFile, writeFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const adminEmail = process.env.SUPABASE_ADMIN_EMAIL;
const adminPassword = process.env.SUPABASE_ADMIN_PASSWORD;
const githubToken = process.env.GITHUB_TOKEN;
const dryRun = process.argv.includes('--dry-run') || !url || !adminEmail || !adminPassword;

// The catalogue is curated by hand and filled by the job, so the job only takes skills people
// actually install. A random 300-skill sample of the ~20,000 on the directory had 7% above the
// floor, so roughly 1,400 qualify; three an hour clears that in about three weeks.
const MIN_INSTALLS = Number(process.env.DISCOVER_MIN_INSTALLS ?? 50_000);
const LIMIT = Number(process.env.DISCOVER_LIMIT ?? 3);

const SITEMAPS = ['https://www.skills.sh/sitemap-skills-1.xml', 'https://www.skills.sh/sitemap-skills-2.xml'];

// Category is a keyword decision over the skill's own description, with the fallback stated on the
// entry. It is the one field the job judges rather than reads.
const CATEGORY_HINTS = [
    ['design', /design|visual|typography|palette|layout|css|animation|motion/i],
    ['frontend', /react|next\.js|frontend|component|tailwind/i],
    ['data', /database|sql|postgres|query|schema|migration/i],
    ['documents', /powerpoint|pptx|document|pdf|spreadsheet|slide/i],
    ['automation', /browser|automation|scrape|crawl|workflow|cli/i],
    ['video', /video|remotion|ffmpeg|clip/i],
    ['planning', /plan|design doc|spec|brainstorm|requirements/i],
    ['dev-quality', /test|debug|refactor|architecture|review|security/i],
];

async function text(target, headers = {}) {
    const res = await fetch(target, { headers: { 'user-agent': 'skillatlas-discovery', ...headers } });
    if (!res.ok) throw new Error(`${target}: ${res.status}`);
    return res.text();
}

async function json(target, headers = {}) {
    const res = await fetch(target, { headers: { 'user-agent': 'skillatlas-discovery', accept: 'application/vnd.github+json', ...headers } });
    if (!res.ok) throw new Error(`${target}: ${res.status}`);
    return res.json();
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
        if (parts.length === 3) out.push({ url: loc, owner: parts[0], repo: parts[1], skill: parts[2] });
    }
    return out;
}

function today() {
    return new Date().toISOString().slice(0, 10);
}

async function signIn() {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    if (!res.ok) throw new Error(`sign-in refused: ${res.status} ${(await res.text()).slice(0, 160)}`);
    const body = await res.json();
    if (!body.access_token) throw new Error('sign-in returned no token');
    return body.access_token;
}

async function existing(token) {
    if (dryRun) {
        const { readFile } = await import('node:fs/promises');
        const rows = JSON.parse(await readFile('content/skills.json', 'utf8'));
        return new Set(rows.map((r) => r.id));
    }
    // Published rows are what the catalogue already has. A pending row is a candidate the job
    // started and did not finish, so it comes round again and is finished on the next run.
    const res = await fetch(`${url}/rest/v1/skills?select=id,source_key&status=eq.published`, {
        headers: { apikey: anonKey, authorization: `Bearer ${token}`, accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`reading skills: ${res.status} ${(await res.text()).slice(0, 160)}`);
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
    // The page prints the count as a labelled stat block. Anything looser picks up the weekly
    // sparkline or a site-wide figure, and a wrong install number is worse than a missing one.
    const statBlock = html.match(/<span>\s*Installs\s*<\/span><\/div><div[^>]*>([\d.,]+\s*[kKmM]?)</);
    const installs = statBlock ? parseInstalls(statBlock[1]) : null;
    return {
        install: install ? `npx skills add ${install[1]}${install[2] ? ` --skill ${install[2]}` : ''}` : null,
        repo: install ? install[1].replace(/\.git$/, '') : null,
        installs,
    };
}

/** The skill's own SKILL.md, wherever the repository keeps it. */
async function skillFile(candidate, repo, headers) {
    const paths = [];
    try {
        const tree = await json(`https://api.github.com/repos/${repo.full_name}/git/trees/${repo.default_branch}?recursive=1`, headers);
        for (const node of tree.tree ?? []) {
            if (node.type === 'blob' && /(^|\/)SKILL\.md$/i.test(node.path)) paths.push(node.path);
        }
    } catch (err) {
        console.warn(`  cannot list ${repo.full_name}: ${err.message}`);
        return null;
    }
    // The skill's own file first, then a repository that ships exactly one.
    const own = paths.find((path) => path.split('/').includes(candidate.skill)) ?? (paths.length === 1 ? paths[0] : null);
    if (!own) return null;
    try {
        return await text(`https://raw.githubusercontent.com/${repo.full_name}/${repo.default_branch}/${own}`);
    } catch {
        return null;
    }
}

function frontmatter(md) {
    const match = md.match(/^---\s*\n([\s\S]*?)\n---/);
    if (!match) return {};
    const out = {};
    for (const line of match[1].split('\n')) {
        const kv = line.match(/^([a-zA-Z_-]+):\s*(.*)$/);
        if (!kv) continue;
        out[kv[1].toLowerCase()] = kv[2].replace(/^["']|["']$/g, '').trim();
    }
    return out;
}

/** The description as the skill states it, plus a "use when" line only if the file has one. */
function fromSkillFile(md, fallbackName) {
    if (!md) return { name: fallbackName, description: null, useWhen: null };
    const fm = frontmatter(md);
    const body = md.replace(/^---[\s\S]*?---/, '');
    const heading = body.match(/^#\s+(.+)$/m);
    const firstParagraph = body
        .split('\n')
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('#') && !l.startsWith('```'));
    const useLine = body.match(/^.*\buse (?:this|it) when\b.*$/im);
    return {
        name: fm.name || heading?.[1]?.trim() || fallbackName,
        description: fm.description || firstParagraph || null,
        useWhen: useLine ? useLine[0].replace(/^[-*\s]+/, '').trim() : null,
    };
}

/** A grounded "use it when" line, built only from what the skill's own description states. */
function useWhenFrom(description, ownLine, skillName) {
    if (ownLine) return ownLine;
    let d = description.replace(/\s+/g, ' ').trim();
    // A description that opens with the skill's own name reads better without it, and only then:
    // any other dash is part of the sentence and stays.
    const head = d.match(/^(.{1,60}?)\s+[-\u2013\u2014]\s+/);
    const slug = String(skillName ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (head && slug && head[1].toLowerCase().replace(/[^a-z0-9]/g, '').includes(slug.slice(0, 6))) {
        d = d.slice(head[0].length);
    }
    d = d.replace(/\.$/, '').trim();
    const verb = /^(design|get|make|build|create|generate|edit|write|run|review|analyse|analyze|check|convert|deploy|test|debug|scaffold|manage|find|search|turn|render|plan|refactor|improve|fix|install|set|add|extract|summari[sz]e|translate|format|automate|extend|wrap|query|audit|optimise|optimize)\b/i;
    if (verb.test(d)) return `Use when you need to ${d.charAt(0).toLowerCase()}${d.slice(1)}.`;
    return `Use when the work matches what the skill says it does: ${d}.`;
}

/** The first real image in the repository README, if it has one that is not a badge or a chart. */
async function readmeImage(repo, headers) {
    try {
        const res = await fetch(`https://api.github.com/repos/${repo.full_name}/readme`, {
            headers: { ...headers, accept: 'application/vnd.github.raw' },
        });
        if (!res.ok) return null;
        const md = await res.text();
        for (const match of md.matchAll(/!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g)) {
            const alt = match[1].trim();
            const src = match[2];
            if (!alt || /star|badge|shield|chart|logo/i.test(alt)) continue;
            if (/star-history|shields\.io|badge/i.test(src)) continue;
            if (!/\.(png|jpe?g|webp)(\?|$)/i.test(src)) continue;
            return { screenshot: src, alt };
        }
    } catch {
        /* no image is a fine outcome */
    }
    return null;
}

function categoryOf(description) {
    if (!description) return 'discovery';
    for (const [name, pattern] of CATEGORY_HINTS) if (pattern.test(description)) return name;
    return 'discovery';
}

const token = dryRun ? null : await signIn();
// Refresh mode re-drafts the entries the job already published, so a better draft reaches the
// rows it wrote before rather than leaving them thin.
const refresh = /^(1|true)$/i.test(process.env.DISCOVER_REFRESH ?? '');
// A capture kept in the repository wins over anything the job could find on its own.
const captures = JSON.parse(await readFile(new URL('../content/captures.json', import.meta.url), 'utf8'));
const candidates = [];
if (refresh) {
    const res = await fetch(
        `${url}/rest/v1/skills?select=id,source_key&provenance->>drafted_by=eq.hourly%20discovery%20job`,
        { headers: { apikey: anonKey, authorization: `Bearer ${token}`, accept: 'application/json' } },
    );
    if (!res.ok) throw new Error(`reading drafted rows: ${res.status} ${(await res.text()).slice(0, 160)}`);
    for (const row of await res.json()) {
        if (!row.source_key) continue;
        const [repoPart, skill] = row.source_key.split('#');
        const [owner, repo] = repoPart.split('/');
        if (!owner || !repo || !skill) continue;
        candidates.push({ url: `https://www.skills.sh/${owner}/${repo}/${skill}`, owner, repo, skill, sourceKey: row.source_key });
    }
    console.log(`discovery: refreshing ${candidates.length} entries the job published earlier`);
} else {
    const known = await existing(token);
    for (const sitemap of SITEMAPS) {
        const xml = await text(sitemap);
        for (const c of skillUrls(xml)) {
            const sourceKey = `${c.owner}/${c.repo}#${c.skill}`;
            if (known.has(c.skill) || known.has(sourceKey)) continue;
            candidates.push({ ...c, sourceKey });
        }
    }
}

console.log(
    `discovery: ${candidates.length} skills on the directory that the catalogue does not have; ` +
        `taking up to ${LIMIT} with at least ${MIN_INSTALLS.toLocaleString('en-US')} installs`,
);

const ghHeaders = githubToken ? { authorization: `Bearer ${githubToken}` } : {};
const rows = [];
for (const candidate of candidates) {
    let data;
    try {
        data = await pageData(candidate);
    } catch (err) {
        console.warn(`skip ${candidate.url}: ${err.message}`);
        continue;
    }
    if (!data.install || !data.repo) continue;
    if (data.installs === null || data.installs < MIN_INSTALLS) continue;

    let repo = null;
    try {
        const repoPath = new URL(data.repo).pathname.replace(/^\//, '');
        repo = await json(`https://api.github.com/repos/${repoPath}`, ghHeaders);
    } catch (err) {
        console.warn(`skip ${candidate.skill}: repository not readable (${err.message})`);
        continue;
    }
    if (repo.archived) {
        console.log(`skip ${candidate.skill}: repository is archived`);
        continue;
    }

    const md = await skillFile(candidate, repo, ghHeaders);
    const own = fromSkillFile(md, candidate.skill);
    if (!own.description) {
        console.log(`skip ${candidate.skill}: no description in the skill file`);
        continue;
    }

    const capture = captures[candidate.skill] ?? null;
    const image = capture ? null : await readmeImage(repo, ghHeaders);
    const licence = repo.license
        ? {
              spdx: repo.license.spdx_id ?? null,
              scope: `repository ${repo.full_name}`,
              source: `https://api.github.com/repos/${repo.full_name}/license`,
              checked_on: today(),
              note: repo.license.spdx_id
                  ? `${repo.license.spdx_id} as GitHub reads the repository licence file; read ${today()}.`
                  : `GitHub reports a licence file it cannot name; read ${today()}.`,
          }
        : {
              spdx: null,
              scope: `repository ${repo.full_name}`,
              source: `https://api.github.com/repos/${repo.full_name}`,
              checked_on: today(),
              note: `No licence file in the repository, which means all rights reserved; read ${today()}.`,
          };

    rows.push({
        id: candidate.skill,
        name: own.name,
        author: candidate.owner,
        category: categoryOf(own.description),
        one_liner: own.description.length > 160 ? `${own.description.slice(0, 157).trimEnd()}...` : own.description,
        what_it_is: own.description,
        use_when: useWhenFrom(own.description, own.useWhen, candidate.skill),
        install: data.install,
        status: 'published',
        links: { repo: data.repo, skill_page: candidate.url },
        popularity: {
            installs: data.installs,
            repo_stars: typeof repo.stargazers_count === 'number' ? repo.stargazers_count : undefined,
            source: `${candidate.url} and the GitHub API`,
            checked_on: today(),
        },
        // No quality check has been run on a skill the job just found; an empty record says that.
        quality: {},
        trend: { direction: 'steady', note: 'First reading; no earlier count to compare with.' },
        license: licence,
        opinions: [],
        media: capture
            ? capture
            : image
              ? { screenshot: image.screenshot, alt: image.alt, credit: `image from the ${repo.full_name} README` }
              : null,
        source_key: candidate.sourceKey,
        provenance: {
            drafted_by: 'hourly discovery job',
            drafted_on: today(),
            last_checked: today(),
            sources: ['skills.sh directory page', 'GitHub API', 'the skill SKILL.md'],
            category_basis: 'keyword decision over the description; the directory page lists no category',
        },
    });
    if (rows.length >= LIMIT) break;
}

if (rows.length === 0) {
    console.log('discovery: nothing new to publish');
    process.exit(0);
}

if (dryRun) {
    await writeFile('/tmp/discovery-preview.json', `${JSON.stringify(rows, null, 2)}\n`);
    console.log(`discovery: dry run (no admin credentials), would publish ${rows.length}: ${rows.map((r) => r.id).join(', ')}`);
    process.exit(0);
}

let published = 0;
for (const row of rows) {
    const res = await fetch(`${url}/rest/v1/skills`, {
        method: 'POST',
        headers: {
            apikey: anonKey,
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
            prefer: 'return=minimal,resolution=merge-duplicates',
        },
        body: JSON.stringify([row]),
    });
    if (!res.ok) {
        console.warn(`  failed ${row.id}: ${res.status} ${(await res.text()).slice(0, 200)}`);
        continue;
    }
    published += 1;
    console.log(`  published: ${row.id} (${row.popularity.installs.toLocaleString('en-US')} installs, ${row.license?.spdx ?? 'no licence file'})`);
}
console.log(`discovery: published ${published} of ${rows.length}; the next build puts them on the site`);
