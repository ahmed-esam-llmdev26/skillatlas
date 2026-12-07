import { categories, skills } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { CatalogueSearch } from '@/components/CatalogueSearch';

export const metadata = { title: 'Skills — SkillAtlas' };

export default function SkillsPage() {
    return (
        <>
            <PageHeader
                title="All skills"
                intro="Search the whole catalogue by name, author, category or what a skill does. Filter by category, licence and reach, then open any entry for its sources and read dates."
                meta={`${skills.length} entries`}
            />
            <CatalogueSearch categories={categories.map((c) => ({ id: c.id, label: c.label }))} />
        </>
    );
}
