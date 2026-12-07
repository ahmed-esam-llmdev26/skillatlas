import Link from 'next/link';
import type { Skill } from '@/lib/schema';
import { formatCount, importanceScore, weeklyChange } from '@/lib/rank';

export function SkillCard({ skill }: { skill: Skill }) {
    const change = weeklyChange(skill);
    const week = skill.popularity.installs_weekly;
    return (
        <Link
            href={`/skills/${skill.id}/`}
            className="hoverable -mx-3 grid grid-cols-1 gap-x-6 gap-y-2 border-t border-line px-3 py-4 md:grid-cols-[minmax(0,1fr)_repeat(3,5.5rem)] md:items-baseline"
        >
            <div className="min-w-0">
                <h3 className="text-[17px] leading-6">{skill.name}</h3>
                <p className="ui mt-0.5 text-[12px] text-ink-3">
                    {skill.author} · {skill.category}
                </p>
                <p className="mt-1.5 max-w-[58ch] text-[14.5px] leading-6 text-ink-2">{skill.one_liner}</p>
            </div>
            <div className="md:text-right">
                <p className="num text-[15px] leading-5">{formatCount(skill.popularity.installs)}</p>
                <p className="ui text-[11px] text-ink-3">installs</p>
            </div>
            <div className="md:text-right">
                <p className="num text-[15px] leading-5">
                    {typeof week === 'number' ? formatCount(week) : '—'}
                    {change !== null ? (
                        <span className={`ml-1.5 text-[11px] ${change < 0 ? 'text-danger' : 'text-accent'}`}>
                            {change > 0 ? '+' : ''}
                            {change.toFixed(1)}%
                        </span>
                    ) : null}
                </p>
                <p className="ui text-[11px] text-ink-3">this week</p>
            </div>
            <div className="md:text-right">
                <p className="num text-[15px] leading-5">{importanceScore(skill)}</p>
                <p className="ui text-[11px] text-ink-3">score</p>
            </div>
        </Link>
    );
}
