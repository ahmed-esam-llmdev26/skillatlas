import Link from 'next/link';
import { PageHeader } from '@/components/PageHeader';
import { gallery } from '@/lib/gallery';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'What people built — SkillAtlas',
    description: 'Real projects made with a skill from the catalogue, listed by their builders and only once they have given permission to show them.',
    path: '/gallery/',
});

const KIND_LABEL: Record<string, string> = {
    'author-demo': "Built by the skill's author",
    independent: 'Built by someone else',
};

export default function GalleryPage() {
    const data = gallery();
    const bySkill = new Map<string, number>();
    for (const build of data.builds) bySkill.set(build.skill_id, (bySkill.get(build.skill_id) ?? 0) + 1);

    return (
        <>
            <PageHeader
                title="What people built"
                intro="Real projects made with a skill in this catalogue. Every entry is listed by its builder and only appears once they have given permission to show it."
                meta={data.source}
            />

            {data.builds.length === 0 ? (
                <div className="card px-5 py-8">
                    <p className="text-[14px]">No published builds yet.</p>
                    <p className="mt-2 text-[13px] text-ink-2">
                        A build shows up here after it is submitted with permission and published. Nothing is listed on
                        someone else&apos;s behalf.
                    </p>
                </div>
            ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                    {data.builds.map((build) => (
                        <article key={build.id} className="card flex flex-col gap-3 p-4">
                            {build.screenshot ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={build.screenshot} alt={`${build.title} screenshot`} className="w-full rounded border border-line" />
                            ) : (
                                <div className="grid h-32 place-items-center rounded border border-dashed border-line text-[12px] text-ink-2">
                                    no screenshot
                                </div>
                            )}
                            <div>
                                <h2 className="text-[15px]">{build.title}</h2>
                                <p className="mt-1 text-[12px] text-ink-2">
                                    {build.builder} · {KIND_LABEL[build.kind] ?? build.kind}
                                </p>
                            </div>
                            {build.note ? <p className="text-[13px] text-ink-2">{build.note}</p> : null}
                            <div className="mt-auto flex items-center justify-between gap-3 text-[12px]">
                                <Link href={`/skills/${build.skill_id}/`} className="text-accent">
                                    {build.skill_id}
                                </Link>
                                {build.url ? (
                                    <a href={build.url} className="text-accent" target="_blank" rel="noreferrer">
                                        visit build
                                    </a>
                                ) : (
                                    <span className="text-ink-2">no link given</span>
                                )}
                            </div>
                        </article>
                    ))}
                </div>
            )}

            <p className="mt-6 text-[12px] text-ink-2">
                {data.builds.length} build{data.builds.length === 1 ? '' : 's'} across {bySkill.size} skill
                {bySkill.size === 1 ? '' : 's'} · feed at <span className="num">/api/gallery.json</span>
            </p>
        </>
    );
}
