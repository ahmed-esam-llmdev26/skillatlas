import { meta, skills } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'Sources — SkillAtlas',
    description: 'Every number in the catalogue points back to one of these sources, with the date it was read. A missing signal is shown as a gap, never as a guess.',
    path: '/sources/',
});

export default function SourcesPage() {
    const rows = skills.map((s) => ({
        id: s.id,
        name: s.name,
        source: s.popularity.source,
        checked: s.popularity.checked_on,
        page: s.links.skill_page ?? s.links.repo,
    }));

    return (
        <>
            <PageHeader
                title="Sources"
                intro="Every number in the catalogue points back to one of these. If a signal is missing for an entry, the entry says so instead of showing a guess."
                meta={`Read ${meta.meta.compiled_on}`}
            />

            <section className="mb-10">
                <h2 className="mb-3 text-[18px]">Sources used</h2>
                <div className="card divide-y divide-line">
                    {meta.meta.sources_used.map((s) => (
                        <div key={s.id} className="px-4 py-3">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <a href={s.url} target="_blank" rel="noreferrer" className="text-[13px] text-accent">{s.url}</a>
                                <span className="num text-[12px] text-ink-2">read {s.read_on}</span>
                            </div>
                            <p className="mt-1 text-[12px] text-ink-2">{s.gives}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="mb-10">
                <h2 className="mb-3 text-[18px]">Per-entry provenance</h2>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <thead>
                            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-ink-2">
                                <th scope="col" className="py-2 pr-4 font-normal">Skill</th>
                                <th scope="col" className="py-2 pr-4 font-normal">Signal source</th>
                                <th scope="col" className="py-2 pr-4 font-normal">Checked</th>
                                <th scope="col" className="py-2 font-normal">Page</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r) => (
                                <tr key={r.id} className="border-b border-line text-[13px]">
                                    <th scope="row" className="py-2.5 pr-4 font-normal">{r.name}</th>
                                    <td className="py-2.5 pr-4 text-ink-2">{r.source}</td>
                                    <td className="num py-2.5 pr-4 text-ink-2">{r.checked}</td>
                                    <td className="py-2.5"><a href={r.page} target="_blank" rel="noreferrer" className="text-accent">open</a></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </section>

            <section className="card p-5">
                <h2 className="text-[16px]">Ranking caveat</h2>
                <p className="mt-2 text-[13px] leading-6 text-ink-2">{meta.meta.ranking_caveat}</p>
                <p className="mt-3 text-[13px] leading-6 text-ink-2">{meta.meta.ecosystem_size.note}</p>
            </section>
        </>
    );
}
