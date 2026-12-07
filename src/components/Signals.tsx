import type { Skill } from '@/lib/schema';
import { formatCount, weeklyChange } from '@/lib/rank';

/** Popularity is several signals, never one number. */
export function Signals({ skill }: { skill: Skill }) {
    const p = skill.popularity;
    const change = weeklyChange(skill);
    const rows: { label: string; value: string }[] = [
        { label: 'Installs (total)', value: formatCount(p.installs) },
    ];
    if (typeof p.installs_weekly === 'number') rows.push({ label: 'Installs this week', value: formatCount(p.installs_weekly) });
    if (change !== null) rows.push({ label: 'Weekly change', value: `${change > 0 ? '+' : ''}${change.toFixed(1)}%` });
    if (typeof p.repo_stars === 'number') rows.push({ label: 'Repo stars', value: formatCount(p.repo_stars) });
    for (const [key, value] of Object.entries(skill.quality ?? {})) {
        rows.push({ label: key.replace(/_/g, ' '), value: typeof value === 'number' ? formatCount(value) : value });
    }
    rows.push({ label: 'Checked on', value: p.checked_on });

    return (
        <div>
            <dl className="divide-y divide-line">
                {rows.map((row) => (
                    <div key={row.label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5">
                        <dt className="text-[13px] capitalize text-ink-2">{row.label}</dt>
                        <dd className="num text-[13px] text-ink">{row.value}</dd>
                    </div>
                ))}
            </dl>
            <p className="mt-2 text-[11px] leading-5 text-ink-2">Source: {p.source}</p>
        </div>
    );
}
