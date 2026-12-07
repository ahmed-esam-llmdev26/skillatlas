import { readFileSync } from 'node:fs';

type RepoHealth = {
    checked_at: string;
    archived?: boolean;
    disabled?: boolean;
    stars?: number;
    last_push?: string;
    licence_now?: string | null;
    error?: string;
};

type Report = { generated_at: string; repos: Record<string, RepoHealth> };

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;
const STALE_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

let cached: Report | null | undefined;

/** content/health.json is generated before the build; a missing file means "nothing known", not "healthy". */
export function healthReport(): Report | null {
    if (cached !== undefined) return cached;
    try {
        cached = JSON.parse(readFileSync('content/health.json', 'utf8')) as Report;
    } catch {
        cached = null;
    }
    return cached;
}

function repoOf(repoUrl: string): string | null {
    try {
        return new URL(repoUrl).pathname.replace(/^\//, '').split('/').slice(0, 2).join('/');
    } catch {
        return null;
    }
}

export type EntryHealth = {
    state: 'ok' | 'quiet' | 'unmaintained' | 'unknown';
    label: string;
    notes: string[];
};

/** What the catalogue can honestly say about an entry today, and nothing it cannot. */
export function entryHealth(skill: {
    links: { repo: string };
    popularity: { checked_on: string; repo_stars?: number };
    license?: { spdx: string | null } | null;
}): EntryHealth {
    const notes: string[] = [];
    const report = healthReport();
    const repo = repoOf(skill.links.repo);
    const health = repo && report ? report.repos[repo] : undefined;

    const checked = skill.popularity?.checked_on;
    const figuresStale = !checked || Date.now() - new Date(`${checked}T00:00:00Z`).getTime() > STALE_AFTER_MS;
    if (figuresStale) notes.push(`The install figures were last read on ${checked ?? 'an unrecorded date'}, more than 30 days ago.`);

    if (!health) {
        return {
            state: notes.length ? 'quiet' : 'unknown',
            label: notes.length ? 'Figures need a refresh' : 'Health not checked yet',
            notes: notes.length ? notes : ['This entry has not been checked against its repository yet.'],
        };
    }

    if (health.error) {
        return {
            state: 'unknown',
            label: 'Repository could not be read',
            notes: [...notes, `${health.error}. Treat the project state as unknown rather than fine.`],
        };
    }

    const silentDays = health.last_push ? Math.floor((Date.now() - new Date(health.last_push).getTime()) / (24 * 60 * 60 * 1000)) : null;
    const dead = Boolean(health.archived || health.disabled);
    const quiet = silentDays !== null && Date.now() - new Date(health.last_push as string).getTime() > YEAR_MS;

    if (dead) notes.push(health.archived ? 'The repository is archived.' : 'The repository is disabled.');
    if (quiet) notes.push(`No commit for ${Math.round((silentDays as number) / 30)} months.`);

    const licenceNow = health.licence_now ?? null;
    const licenceThen = skill.license ? skill.license.spdx : null;
    if (licenceThen && licenceNow && licenceThen !== licenceNow) {
        notes.push(`The licence changed from ${licenceThen} to ${licenceNow}.`);
    }
    if (typeof skill.popularity?.repo_stars === 'number' && typeof health.stars === 'number' && health.stars < skill.popularity.repo_stars) {
        notes.push(`Stars fell from ${skill.popularity.repo_stars.toLocaleString('en-US')} to ${health.stars.toLocaleString('en-US')}.`);
    }

    if (dead || quiet) return { state: 'unmaintained', label: 'Unmaintained', notes };
    if (notes.length) return { state: 'quiet', label: 'Worth checking before you rely on it', notes };
    return { state: 'ok', label: 'Healthy', notes: [] };
}
