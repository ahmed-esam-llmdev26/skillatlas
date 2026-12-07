import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { comparisonForSkill, skillById, skills, categoryById } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { InstallBlock } from '@/components/InstallBlock';
import { Signals } from '@/components/Signals';
import { EmptyState } from '@/components/EmptyState';
import { entryHealth } from '@/lib/health';
import { formatCount } from '@/lib/rank';
import { absoluteUrl, pageMetadata } from '@/lib/seo';
import type { Metadata } from 'next';

export function generateStaticParams() {
    return skills.map((s) => ({ id: s.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
    const { id } = await params;
    const skill = skillById(id);
    if (!skill) return { title: 'Skill not found — SkillAtlas' };
    const cat = categoryById(skill.category);
    const licence = skill.license?.spdx ? `${skill.license.spdx} licence` : 'no licence file in the repo';
    const shot = skill.media?.screenshot;
    return pageMetadata({
        title: `${skill.name} by ${skill.author} — SkillAtlas`,
        description: `${skill.one_liner} ${cat?.label ?? skill.category} · ${formatCount(skill.popularity.installs)} installs · ${licence}. Signals checked ${skill.popularity.checked_on}.`,
        path: `/skills/${skill.id}/`,
        image: shot
            ? { url: absoluteUrl(shot), width: 1920, height: 993, alt: skill.media?.alt ?? `${skill.name} page on skills.sh` }
            : undefined,
        type: 'article',
    });
}

export default async function SkillPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const skill = skillById(id);
    if (!skill) notFound();
    const cat = categoryById(skill.category);
    const compare = comparisonForSkill(skill.id);
    const health = entryHealth(skill);
    const links = [
        { label: 'Repository', href: skill.links.repo },
        skill.links.skill_page ? { label: 'Skill page', href: skill.links.skill_page } : null,
        skill.links.docs ? { label: 'Docs', href: skill.links.docs } : null,
        skill.links.registry ? { label: 'Registry', href: skill.links.registry } : null,
    ].filter(Boolean) as { label: string; href: string }[];

    return (
        <>
            <Link href="/skills/" className="mb-6 inline-flex items-center gap-2 text-[13px] text-ink-2 hover:text-ink">
                <ArrowLeft size={14} aria-hidden /> All skills
            </Link>
            <PageHeader title={skill.name} intro={skill.one_liner} meta={`${skill.author} · ${skill.category}`} />

            {health.state !== 'ok' ? (
                <div className={`mb-8 border-l-2 p-4 ${health.state === 'unmaintained' ? 'border-danger bg-surface-2' : 'border-line bg-surface-2'}`}>
                    <p className={`ui text-[11.5px] uppercase tracking-[0.08em] ${health.state === 'unmaintained' ? 'text-danger' : 'text-ink-2'}`}>
                        {health.label}
                    </p>
                    <ul className="mt-2 space-y-1">
                        {health.notes.map((note) => (
                            <li key={note} className="text-[13px] leading-6 text-ink-2">
                                {note}
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}

            <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
                <div className="min-w-0 space-y-8">
                    <section>
                        <h2 className="mb-2 text-[16px]">Install</h2>
                        <InstallBlock command={skill.install} />
                        <p className="mt-2 text-[12px] text-ink-2">Installs into Claude Code, Codex, Cursor and the other agents the skills CLI targets.</p>
                    </section>

                    <section>
                        <h2 className="mb-2 text-[16px]">What it is</h2>
                        <p className="text-[14px] leading-7 text-ink-2">{skill.what_it_is}</p>
                    </section>

                    <section>
                        <h2 className="mb-2 text-[16px]">Use it when</h2>
                        <p className="text-[14px] leading-7 text-ink-2">{skill.use_when}</p>
                    </section>

                    <section>
                        <h2 className="mb-2 text-[16px]">Licence</h2>
                        {skill.license ? (
                            <div className="card p-4">
                                <p className="flex flex-wrap items-center gap-2 text-[13px]">
                                    <span className={`chip ${skill.license.spdx ? '' : 'chip-warn'}`}>
                                        {skill.license.spdx ?? 'All rights reserved'}
                                    </span>
                                    <span className="text-ink-2">{skill.license.scope}</span>
                                </p>
                                {skill.license.note ? <p className="mt-2 text-[12px] leading-6 text-ink-2">{skill.license.note}</p> : null}
                                <p className="mt-2 text-[11px] text-ink-3">
                                    Read {skill.license.checked_on} ·{' '}
                                    <a href={skill.license.source} target="_blank" rel="noreferrer" className="text-accent">
                                        licence source
                                    </a>
                                </p>
                            </div>
                        ) : (
                            <EmptyState title="Licence not recorded">No licence file was read for this entry yet. Treat it as unlicensed until it is checked.</EmptyState>
                        )}
                    </section>

                    {compare ? (
                        <section>
                            <h2 className="mb-2 text-[16px]">Overlaps with</h2>
                            <p className="mb-3 text-[13px] leading-6 text-ink-2">
                                Part of the <Link href={`/compare/${compare.group}/`} className="text-accent capitalize">{compare.group.replace(/-/g, ' ')}</Link> group.
                            </p>
                            <div className="space-y-3">
                                {compare.pairs.filter((p) => p.a === skill.id || p.b === skill.id).map((p) => {
                                    const otherId = p.a === skill.id ? p.b : p.a;
                                    const other = skillById(otherId);
                                    const useThis = p.a === skill.id ? p.use_a_when : p.use_b_when;
                                    const useOther = p.a === skill.id ? p.use_b_when : p.use_a_when;
                                    return (
                                        <div key={`${p.a}-${p.b}`} className="card p-4">
                                            <p className="text-[13px] text-ink-2">Against <span className="text-ink">{other?.name ?? otherId}</span></p>
                                            <p className="mt-2 text-[13px] leading-6"><span className="text-accent">Use this:</span> {useThis}</p>
                                            <p className="mt-1 text-[13px] leading-6"><span className="text-ink-2">Use that:</span> {useOther}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ) : null}

                    <section>
                        <h2 className="mb-2 text-[16px]">What people say</h2>
                        {skill.opinions.length ? (
                            <ul className="space-y-3">
                                {skill.opinions.map((o) => (
                                    <li key={o.url} className="card p-4">
                                        <div className="mb-2 flex flex-wrap items-center gap-2">
                                            <span className={`chip ${stanceClass(o.stance)}`}>{o.stance}</span>
                                            <span className="text-[11px] text-ink-3">
                                                {o.author} · {o.platform}
                                                {typeof o.score_at_read === 'number' ? ` · score ${o.score_at_read} at read` : ''}
                                            </span>
                                        </div>
                                        <blockquote className="text-[13px] leading-6">“{o.quote}”</blockquote>
                                        {o.scope_note ? <p className="mt-2 text-[11px] leading-5 text-ink-3">Scope: {o.scope_note}</p> : null}
                                        <a href={o.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[12px] text-accent">
                                            permalink
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <EmptyState title="No verbatim quote found">
                                Searched Reddit and Hacker News and found nothing specific to this skill. Nothing was written in its place.
                            </EmptyState>
                        )}
                    </section>

                </div>

                <aside className="space-y-6">
                    <section className="card p-4">
                        <h2 className="mb-2 text-[14px]">Signals</h2>
                        <Signals skill={skill} />
                    </section>
                    <section className="card p-4">
                        <h2 className="mb-2 text-[14px]">Trend</h2>
                        <p className="text-[13px] capitalize text-accent">{skill.trend.direction}</p>
                        {skill.trend.note ? <p className="mt-1 text-[13px] leading-6 text-ink-2">{skill.trend.note}</p> : null}
                    </section>
                    <section className="card p-4">
                        <h2 className="mb-2 text-[14px]">Facts</h2>
                        <dl className="space-y-2 text-[13px]">
                            <div className="flex justify-between gap-3"><dt className="text-ink-2">Category</dt><dd>{cat?.label ?? skill.category}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-ink-2">Author</dt><dd>{skill.author}</dd></div>
                            <div className="flex justify-between gap-3"><dt className="text-ink-2">Licence</dt><dd>{skill.license ? (skill.license.spdx ?? 'all rights reserved') : 'not recorded'}</dd></div>
                        </dl>
                    </section>
                    <section className="card p-4">
                        <h2 className="mb-2 text-[14px]">Links</h2>
                        <ul className="space-y-2">
                            {links.map((l) => (
                                <li key={l.href}>
                                    <a href={l.href} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[13px] text-accent">
                                        {l.label} <ExternalLink size={12} aria-hidden />
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>
                </aside>
            </div>

            <section className="mt-10">
                <h2 className="mb-2 text-[16px]">Screenshot</h2>
                <p className="mb-3 text-[12px] text-ink-2">Click the image to open the skill live.</p>
                        {skill.media ? (
                            <figure>
                                <a href={skill.links.skill_page ?? skill.links.repo} target="_blank" rel="noreferrer" className="block">
                                    <img
                                        src={
                                            skill.media.screenshot.startsWith('http')
                                                ? skill.media.screenshot
                                                : `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${skill.media.screenshot}`
                                        }
                                        alt={skill.media.alt}
                                        width={1491}
                                        height={771}
                                        loading="lazy"
                                        className="block w-full border border-line"
                                    />
                                </a>
                                {skill.media.credit ? <figcaption className="mt-2 text-[11px] text-ink-3">{skill.media.credit}</figcaption> : null}
                            </figure>
                        ) : (
                            <EmptyState title="Not captured yet">A capture pass over the skill page is queued for this entry.</EmptyState>
                        )}
            </section>
        </>
    );
}

function stanceClass(stance: 'positive' | 'negative' | 'mixed' | 'caution'): string {
    if (stance === 'positive') return 'border-accent text-accent';
    if (stance === 'negative' || stance === 'caution') return 'border-danger text-danger';
    return 'border-line text-ink-2';
}
