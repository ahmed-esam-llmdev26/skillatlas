import type { MetadataRoute } from 'next';
import { comparisons, meta, skills } from '@/lib/data';
import { absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-static';

/** Built from the same content files the pages render from, so a new entry appears here on the next build. */
export default function sitemap(): MetadataRoute.Sitemap {
    const compiled = new Date(`${meta.meta.compiled_on}T00:00:00Z`);

    const pages: MetadataRoute.Sitemap = [
        { url: absoluteUrl('/'), lastModified: compiled, changeFrequency: 'weekly', priority: 1 },
        { url: absoluteUrl('/skills/'), lastModified: compiled, changeFrequency: 'weekly', priority: 0.9 },
        { url: absoluteUrl('/compare/'), lastModified: compiled, changeFrequency: 'weekly', priority: 0.8 },
        { url: absoluteUrl('/trends/'), lastModified: compiled, changeFrequency: 'weekly', priority: 0.7 },
        { url: absoluteUrl('/gallery/'), lastModified: compiled, changeFrequency: 'monthly', priority: 0.5 },
        { url: absoluteUrl('/sources/'), lastModified: compiled, changeFrequency: 'monthly', priority: 0.5 },
        { url: absoluteUrl('/methodology/'), lastModified: compiled, changeFrequency: 'monthly', priority: 0.6 },
    ];

    const entries: MetadataRoute.Sitemap = skills.map((s) => ({
        url: absoluteUrl(`/skills/${s.id}/`),
        lastModified: new Date(`${s.popularity.checked_on}T00:00:00Z`),
        changeFrequency: 'weekly',
        priority: 0.8,
    }));

    const groups: MetadataRoute.Sitemap = comparisons.map((c) => ({
        url: absoluteUrl(`/compare/${c.group}/`),
        lastModified: compiled,
        changeFrequency: 'weekly',
        priority: 0.6,
    }));

    return [...pages, ...entries, ...groups];
}
