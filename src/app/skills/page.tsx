import { Suspense } from 'react';
import { categories, skills } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { SkillsExplorer } from '@/components/SkillsExplorer';

export const metadata = { title: 'Skills — SkillAtlas' };

export default function SkillsPage() {
    return (
        <>
            <PageHeader
                title="All skills"
                intro="Filter by category, search what a skill does, and sort by importance, installs or weekly change. Every card opens the full entry."
                meta={`${skills.length} entries`}
            />
            <Suspense fallback={<p className="text-[13px] text-ink-2">Loading skills…</p>}>
                <SkillsExplorer skills={skills} categories={categories.map((c) => ({ id: c.id, label: c.label }))} />
            </Suspense>
        </>
    );
}
