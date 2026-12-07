import Link from 'next/link';
import { meta, skills, countByCategory } from '@/lib/data';
import { rankByWeeklyInstalls, formatCount, weeklyChange } from '@/lib/rank';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { CategoryBars } from '@/components/charts';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'What is moving — SkillAtlas',
    description: 'Weekly install volume per entry and the biggest gainers the registry reported, with the caveat that movement is a popularity signal, not a quality one.',
    path: '/trends/',
});

export default function TrendsPage() {
    const gainers = meta.trending_now.top_weekly_gainers;
    const byWeek = rankByWeeklyInstalls(skills).slice(0, 10);
    const up = skills.filter((s) => s.trend.direction === 'up').length;
    const flat = skills.filter((s) => s.trend.direction === 'flat' || s.trend.direction === 'steady').length;
    const down = skills.filter((s) => s.trend.direction === 'down').length;

    return (
        <>
            <PageHeader
                title="What is moving"
                intro="How many installs each entry is pulling per week, plus the biggest gainers the registry reported. Movement is a popularity signal, not a quality signal."
                meta={meta.trending_now.source}
            />

            <section className="mb-10 grid grid-cols-3 gap-3">
                <StatCard label="Rising" value={String(up)} note="direction: up" />
                <StatCard label="Holding" value={String(flat)} note="steady or flat" />
                <StatCard label="Falling" value={String(down)} note="direction: down" />
            </section>

            <section className="mb-10">
                <h2 className="mb-3 text-[18px]">Weekly install volume</h2>
                <div className="card divide-y divide-line">
                    {byWeek.map((s) => {
                        const change = weeklyChange(s);
                        return (
                            <Link key={s.id} href={`/skills/${s.id}/`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-2">
                                <div className="min-w-0">
                                    <p className="truncate text-[14px]">{s.name}</p>
                                    <p className="truncate text-[12px] text-ink-2">{s.trend.note ?? s.one_liner}</p>
                                </div>
                                <span className="num shrink-0 text-right text-[13px]">
                                    <span className="text-ink">{typeof s.popularity.installs_weekly === 'number' ? formatCount(s.popularity.installs_weekly) : '—'}</span>
                                    {change !== null ? (
                                        <span className={`ml-2 text-[11px] ${change < 0 ? 'text-danger' : 'text-accent'}`}>
                                            {change > 0 ? '+' : ''}
                                            {change.toFixed(1)}%
                                        </span>
                                    ) : null}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </section>

            <section className="mb-10 grid gap-4 lg:grid-cols-2">
                <div className="card p-5">
                    <h2 className="mb-1 text-[18px]">Biggest weekly gainers</h2>
                    <p className="mb-4 text-[12px] text-ink-2">Reported by the registry, {meta.trending_now.source}</p>
                    <div className="divide-y divide-line">
                        {gainers.map((g) => (
                            <div key={g.skill} className="flex items-center justify-between gap-4 py-2.5">
                                <div className="min-w-0">
                                    <p className="truncate text-[13px]">{g.skill}</p>
                                    {g.note ? <p className="text-[11px] text-ink-2">{g.note}</p> : null}
                                </div>
                                <span className="num shrink-0 text-[13px] text-accent">{formatCount(g.weekly)}</span>
                            </div>
                        ))}
                    </div>
                    <p className="mt-3 border-t border-line pt-3 text-[11px] leading-5 text-ink-3">{meta.trending_now.warning}</p>
                </div>
                <div className="card p-5">
                    <h2 className="mb-1 text-[18px]">Coverage by category</h2>
                    <p className="mb-4 text-[12px] text-ink-2">Where the catalogue is thin, the next pass goes there.</p>
                    <CategoryBars data={countByCategory().map((c) => ({ name: c.label, value: c.count }))} />
                </div>
            </section>

            <p className="text-[13px] leading-6 text-ink-2">{meta.trending_now.pattern}</p>
        </>
    );
}
