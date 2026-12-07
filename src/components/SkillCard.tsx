import Link from 'next/link';
import type { Skill } from '@/lib/schema';
import { formatCount, importanceScore, weeklyChange } from '@/lib/rank';

export function SkillCard({ skill }: { skill: Skill }) {
    const change = weeklyChange(skill);
    return (
        <Link href={`/skills/${skill.id}/`} className="card hoverable flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="line-clamp-2 text-[15px] leading-6">{skill.name}</h3>
                    <p className="text-[12px] text-ink-2">{skill.author}</p>
                </div>
                <span className="chip shrink-0">{skill.category}</span>
            </div>
            <p className="text-[13px] leading-6 text-ink-2">{skill.one_liner}</p>
            <div className="mt-auto flex items-end justify-between gap-3 pt-1">
                <div>
                    <p className="num text-[15px]">{formatCount(skill.popularity.installs)}</p>
                    <p className="text-[11px] text-ink-2">installs</p>
                </div>
                <div className="text-right">
                    <p className={`num text-[13px] ${change !== null && change < 0 ? 'text-danger' : 'text-accent'}`}>
                        {change !== null
                            ? `${change > 0 ? '+' : ''}${change.toFixed(1)}%`
                            : typeof skill.popularity.installs_weekly === 'number'
                              ? formatCount(skill.popularity.installs_weekly)
                              : '—'}
                    </p>
                    <p className="text-[11px] text-ink-2">{change !== null ? 'weekly' : 'this week'}</p>
                </div>
                <div className="text-right">
                    <p className="num text-[13px] text-ink-2">{importanceScore(skill)}</p>
                    <p className="text-[11px] text-ink-2">score</p>
                </div>
            </div>
        </Link>
    );
}
