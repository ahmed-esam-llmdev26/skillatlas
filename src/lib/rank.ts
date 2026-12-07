import type { Skill } from './schema';

/** 0-100. Installs carry most of the weight, stars and quality the rest. */
export function importanceScore(skill: Skill): number {
    const installs = Math.log10(skill.popularity.installs + 1);
    const stars = Math.log10((skill.popularity.repo_stars ?? 0) + 1);
    const quality = Object.keys(skill.quality ?? {}).length;
    const raw = installs * 11 + stars * 4 + quality * 2;
    return Math.round(Math.min(100, raw));
}

/** Weekly change in percent, from the reported figure or derived from the two weeks. */
export function weeklyChange(skill: Skill): number | null {
    const p = skill.popularity;
    if (typeof p.weekly_change_pct === 'number') return p.weekly_change_pct;
    if (typeof p.installs_weekly === 'number' && typeof p.installs_last_week === 'number' && p.installs_last_week > 0) {
        return ((p.installs_weekly - p.installs_last_week) / p.installs_last_week) * 100;
    }
    return null;
}

export function rankByImportance(skills: Skill[]): Skill[] {
    return [...skills].sort((a, b) => importanceScore(b) - importanceScore(a) || a.name.localeCompare(b.name));
}

export function rankByTrend(skills: Skill[]): Skill[] {
    return [...skills].sort((a, b) => (weeklyChange(b) ?? -Infinity) - (weeklyChange(a) ?? -Infinity) || a.name.localeCompare(b.name));
}

/** Weekly volume, which every entry carries, unlike a week-over-week percentage. */
export function rankByWeeklyInstalls(skills: Skill[]): Skill[] {
    return [...skills]
        .filter((s) => typeof s.popularity.installs_weekly === 'number')
        .sort((a, b) => (b.popularity.installs_weekly ?? 0) - (a.popularity.installs_weekly ?? 0) || a.name.localeCompare(b.name));
}

export function formatCount(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
    return String(n);
}
