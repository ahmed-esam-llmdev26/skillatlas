import { categories, skills } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { CatalogueSearch } from '@/components/CatalogueSearch';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'All skills — SkillAtlas',
    description: 'Search and filter the whole catalogue by name, author, category, licence or reach. Every entry carries its sources and read dates.',
    path: '/skills/',
});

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
