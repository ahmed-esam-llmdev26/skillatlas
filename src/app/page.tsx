import Link from 'next/link';
import { categories, comparisons, meta, skills, countByCategory } from '@/lib/data';
import { rankByImportance, rankByWeeklyInstalls, formatCount, weeklyChange } from '@/lib/rank';
import { PageHeader } from '@/components/PageHeader';
import { StatCard } from '@/components/StatCard';
import { BarList, CategoryBars } from '@/components/charts';
import { EmptyState } from '@/components/EmptyState';
import { SITE_DESCRIPTION, pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'SkillAtlas — agent skills, curated',
    description: SITE_DESCRIPTION,
    path: '/',
});

export default function CataloguePage() {
    const byImportance = rankByImportance(skills);
    const byWeek = rankByWeeklyInstalls(skills).slice(0, 5);
    const topInstalls = [...skills]
        .sort((a, b) => b.popularity.installs - a.popularity.installs)
        .slice(0, 10)
        .map((s) => ({ name: s.name, value: s.popularity.installs }));
    const totalInstalls = skills.reduce((sum, s) => sum + s.popularity.installs, 0);
    const checkedOn = meta.meta.compiled_on;
    const noQuotes = skills.filter((s) => s.opinions.length === 0);
    const noLicence = skills.filter((s) => !s.license?.spdx);
    const packLevel = skills.filter((s) => s.opinions.some((o) => o.scope_note));

    return (
        <>
            <PageHeader
                title="Agent skills, curated"
                intro="Every entry says what the skill does, how to install it, how popular it is across several signals, and when to pick it over the skill it overlaps with. Popularity alone is not a quality claim: an independent blind test of 574 skills found 319 that did not beat the no-skill baseline."
                meta={`Checked ${checkedOn}`}
            />

            <section className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Skills" value={String(skills.length)} note={`${categories.length} categories`} />
                <StatCard label="Total installs" value={formatCount(totalInstalls)} note="across catalogued skills" />
                <StatCard label="Comparisons" value={String(comparisons.length)} note="overlapping groups" />
                <StatCard label="Top by score" value={byImportance[0]?.name ?? '—'} note={`${byImportance[0]?.category ?? ''}`} />
            </section>

            <section className="mb-10 grid gap-4 lg:grid-cols-2">
                <div className="card p-5">
                    <h2 className="mb-1 text-[18px]">Most installed</h2>
                    <p className="mb-4 text-[12px] text-ink-2">Total installs, {meta.meta.sources_used.length} sources, read {checkedOn}.</p>
                    <BarList data={topInstalls} unit="installs" />
                </div>
                <div className="card p-5">
                    <h2 className="mb-1 text-[18px]">Where the catalogue is thin</h2>
                    <p className="mb-4 text-[12px] text-ink-2">Skills per category, thinnest first. The short bars are where the next research pass goes.</p>
                    <CategoryBars data={countByCategory().map((c) => ({ name: c.label, value: c.count }))} />
                </div>
            </section>

            <section className="mb-10">
                <div className="mb-3 flex items-baseline justify-between">
                    <h2 className="text-[18px]">Most installs this week</h2>
                    <Link href="/trends/" className="ui link text-[13px]">
                        All trends
                    </Link>
                </div>
                <div className="card divide-y divide-line">
                    {byWeek.map((s, i) => {
                        const change = weeklyChange(s);
                        return (
                            <Link key={s.id} href={`/skills/${s.id}/`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-surface-2">
                                <div className="min-w-0">
                                    <p className="truncate text-[14px]">
                                        <span className="num mr-2 text-ink-2">{i + 1}</span>
                                        {s.name}
                                    </p>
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

            <section className="mb-10">
                <div className="mb-3 flex items-baseline justify-between">
                    <h2 className="text-[18px]">Compare before you install</h2>
                    <Link href="/compare/" className="ui link text-[13px]">
                        All comparisons
                    </Link>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                    {comparisons.map((c) => (
                        <Link key={c.group} href={`/compare/${c.group}/`} className="card hoverable p-4">
                            <p className="text-[14px] font-medium capitalize">{c.group.replace(/-/g, ' ')}</p>
                            <p className="mt-1 text-[12px] text-ink-2">{c.members.length} skills · {c.pairs.length} head-to-heads</p>
                            <p className="mt-2 line-clamp-3 text-[13px] leading-6 text-ink-2">{c.verdict}</p>
                        </Link>
                    ))}
                </div>
            </section>

            <section>
                <h2 className="mb-3 text-[18px]">What is still missing</h2>
                <div className="grid gap-3 md:grid-cols-2">
                    <EmptyState title={`${noQuotes.length} entries have no verbatim quote`}>
                        Nothing specific to {noQuotes.map((s) => s.name).join(', ')} turned up on Reddit or Hacker News. The entries say so instead of filling the space with editorial text.
                    </EmptyState>
                    <EmptyState title={`${noLicence.length} entries have no licence file`}>
                        No LICENSE file in the repository root for {noLicence.map((s) => s.name).join(', ')}. They render as all rights reserved, which is the default when nothing is granted.
                    </EmptyState>
                    <EmptyState title={`${packLevel.length} quotes are about a pack, not the skill`}>
                        {packLevel.map((s) => s.name).join(', ')} ship inside a larger pack and the comments found were about the pack. Each quote carries a scope note saying so.
                    </EmptyState>
                    <EmptyState title="Demand from job ads: not in this batch">
                        The catalogue does not claim a job-market number it has not sourced.
                    </EmptyState>
                </div>
            </section>
        </>
    );
}
