#!/usr/bin/env node
// Check each entry's own repository, so the catalogue can say when a skill has gone
// quiet instead of presenting a dead project as a live one. Writes content/health.json,
// which the site reads at build time; nothing here edits an entry by hand.
//
// Unauthenticated GitHub allows 60 requests an hour, so a GITHUB_TOKEN is welcome but
// not required at this size. A repo that cannot be read is recorded as unknown, never
// as healthy.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_AFTER_DAYS = 30;

const skills = JSON.parse(readFileSync('content/skills.json', 'utf8'));
const headers = { 'user-agent': 'skillatlas-health', accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

function repoOf(entry) {
    try {
        const path = new URL(entry.links.repo).pathname.replace(/^\//, '').split('/').slice(0, 2).join('/');
        return path;
    } catch {
        return null;
    }
}

function licenceOf(entry) {
    return entry.license ? entry.license.spdx : null;
}

const repos = {};
const seen = new Set();

for (const entry of skills) {
    const repo = repoOf(entry);
    if (!repo || seen.has(repo)) continue;
    seen.add(repo);

    let data;
    try {
        const res = await fetch(`https://api.github.com/repos/${repo}`, { headers });
        if (!res.ok) throw new Error(`${res.status}`);
        data = await res.json();
    } catch (err) {
        repos[repo] = { checked_at: new Date().toISOString(), error: `could not read the repository (${err.message})` };
        console.warn(`health: ${repo}: ${err.message}`);
        continue;
    }

    repos[repo] = {
        checked_at: new Date().toISOString(),
        archived: Boolean(data.archived),
        disabled: Boolean(data.disabled),
        stars: data.stargazers_count,
        last_push: data.pushed_at,
        licence_now: data.license?.spdx_id ?? null,
        open_issues: data.open_issues_count,
    };
}

const report = { generated_at: new Date().toISOString(), repos };
writeFileSync('content/health.json', `${JSON.stringify(report, null, 2)}\n`);
mkdirSync('public/api', { recursive: true });
writeFileSync('public/api/health.json', `${JSON.stringify(report, null, 2)}\n`);

// A short summary so the run log says what changed rather than only that it ran.
let unmaintained = 0;
let licenceChanged = 0;
for (const entry of skills) {
    const repo = repoOf(entry);
    const health = repo ? repos[repo] : null;
    if (!health || health.error) continue;
    const silent = health.last_push ? Date.now() - new Date(health.last_push).getTime() > YEAR_MS : false;
    if (health.archived || health.disabled || silent) unmaintained += 1;
    if (licenceOf(entry) && health.licence_now && licenceOf(entry) !== health.licence_now) licenceChanged += 1;
}

const stale = skills.filter((s) => {
    const checked = s.popularity?.checked_on;
    if (!checked) return true;
    return Date.now() - new Date(`${checked}T00:00:00Z`).getTime() > STALE_AFTER_DAYS * DAY_MS;
}).length;

console.log(
    `health: checked ${Object.keys(repos).length} repositories · ${unmaintained} unmaintained · ` +
        `${licenceChanged} licence changed · ${stale} entries with figures older than ${STALE_AFTER_DAYS} days`,
);
