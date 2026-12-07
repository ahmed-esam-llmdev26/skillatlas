import Link from 'next/link';
import { comparisons, skillById } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'Compare overlapping skills — SkillAtlas',
    description: 'Skills grouped by the job they do, not by category. Each head-to-head says when this one wins and when the other does.',
    path: '/compare/',
});

export default function CompareIndex() {
    return (
        <>
            <PageHeader
                title="Compare overlapping skills"
                intro="Skills are grouped by the job they do, not by category. Each group lists the head-to-heads: when this one wins, when the other does."
                meta={`${comparisons.length} groups`}
            />
            <div className="space-y-4">
                {comparisons.map((c) => (
                    <Link key={c.group} href={`/compare/${c.group}/`} className="card hoverable block p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 className="text-[18px] capitalize">{c.group.replace(/-/g, ' ')}</h2>
                            <span className="chip">{c.members.length} skills · {c.pairs.length} {c.pairs.length === 1 ? 'pair' : 'pairs'}</span>
                        </div>
                        <p className="mt-3 text-[13px] leading-6 text-ink-2">{c.verdict}</p>
                        <p className="mt-3 flex flex-wrap gap-2 text-[12px] text-ink-2">
                            {c.members.map((m) => <span key={m} className="chip">{skillById(m)?.name ?? m}</span>)}
                        </p>
                    </Link>
                ))}
            </div>
        </>
    );
}
