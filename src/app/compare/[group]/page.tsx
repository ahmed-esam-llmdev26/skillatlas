import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { comparisonByGroup, comparisons, skillById } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { formatCount, importanceScore, weeklyChange } from '@/lib/rank';
import { OG_CARD_SIZE, absoluteUrl, pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';

export function generateStaticParams() {
    return comparisons.map((c) => ({ group: c.group }));
}

export async function generateMetadata({ params }: { params: Promise<{ group: string }> }): Promise<Metadata> {
    const { group: slug } = await params;
    const c = comparisonByGroup(slug);
    if (!c) return { title: 'Compare — SkillAtlas' };
    const names = c.members.map((m) => skillById(m)?.name ?? m);
    return pageMetadata({
        title: `Compare ${c.group.replace(/-/g, ' ')} — SkillAtlas`,
        description: `${c.verdict} Head-to-head: ${names.join(', ')}.`,
        path: `/compare/${c.group}/`,
        image: {
            url: absoluteUrl(`/og/compare-${c.group}.png`),
            ...OG_CARD_SIZE,
            alt: `SkillAtlas comparison: ${names.join(' vs ')}`,
        },
    });
}

export default async function CompareGroup({ params }: { params: Promise<{ group: string }> }) {
    const { group: slug } = await params;
    const group = comparisonByGroup(slug);
    if (!group) notFound();
    const members = group.members.map((id) => skillById(id)).filter(Boolean);

    return (
        <>
            <Link href="/compare/" className="mb-6 inline-flex items-center gap-2 text-[13px] text-ink-2 hover:text-ink">
                <ArrowLeft size={14} aria-hidden /> All comparisons
            </Link>
            <PageHeader title={group.group.replace(/-/g, ' ')} intro={group.verdict} meta={`${group.members.length} skills`} />

            <section className="mb-10 overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left">
                    <caption className="sr-only">Signals for each skill in this group</caption>
                    <thead>
                        <tr className="border-b border-line text-[12px] uppercase tracking-wide text-ink-2">
                            <th scope="col" className="py-2 pr-4 font-normal">Skill</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Installs</th>
                            <th scope="col" className="py-2 pr-4 font-normal">This week</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Stars</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Score</th>
                            <th scope="col" className="py-2 font-normal">Licence</th>
                        </tr>
                    </thead>
                    <tbody>
                        {members.map((s) => {
                            if (!s) return null;
                            const change = weeklyChange(s);
                            return (
                                <tr key={s.id} className="border-b border-line align-top text-[13px]">
                                    <th scope="row" className="py-3 pr-4 font-normal">
                                        <Link href={`/skills/${s.id}/`} className="text-accent">{s.name}</Link>
                                        <p className="mt-1 max-w-[36ch] text-[12px] text-ink-2">{s.one_liner}</p>
                                    </th>
                                    <td className="num py-3 pr-4">{formatCount(s.popularity.installs)}</td>
                                    <td className="num py-3 pr-4">
                                        <span className="text-ink">{typeof s.popularity.installs_weekly === 'number' ? formatCount(s.popularity.installs_weekly) : '—'}</span>
                                        {change !== null ? (
                                            <span className={`ml-2 text-[11px] ${change < 0 ? 'text-danger' : 'text-accent'}`}>
                                                {change > 0 ? '+' : ''}{change.toFixed(1)}%
                                            </span>
                                        ) : null}
                                    </td>
                                    <td className="num py-3 pr-4">{s.popularity.repo_stars ? formatCount(s.popularity.repo_stars) : '—'}</td>
                                    <td className="num py-3 pr-4">{importanceScore(s)}</td>
                                    <td className={`py-3 ${s.license && !s.license.spdx ? 'text-danger' : 'text-ink-2'}`}>{s.license ? (s.license.spdx ?? 'all rights reserved') : 'not recorded'}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </section>

            <section className="space-y-4">
                <h2 className="text-[18px]">Head to head</h2>
                {group.pairs.map((p) => (
                    <div key={`${p.a}-${p.b}`} className="card p-5">
                        <p className="text-[14px]">
                            <Link href={`/skills/${p.a}/`} className="text-accent">{skillById(p.a)?.name ?? p.a}</Link>
                            <span className="mx-2 text-ink-2">vs</span>
                            <Link href={`/skills/${p.b}/`} className="text-accent">{skillById(p.b)?.name ?? p.b}</Link>
                        </p>
                        <div className="mt-3 grid gap-3 md:grid-cols-2">
                            <div className="bg-surface-2 p-3">
                                <p className="text-[12px] uppercase tracking-wide text-ink-2">Use {skillById(p.a)?.name ?? p.a} when</p>
                                <p className="mt-1 text-[13px] leading-6">{p.use_a_when}</p>
                            </div>
                            <div className="bg-surface-2 p-3">
                                <p className="text-[12px] uppercase tracking-wide text-ink-2">Use {skillById(p.b)?.name ?? p.b} when</p>
                                <p className="mt-1 text-[13px] leading-6">{p.use_b_when}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </section>
        </>
    );
}
