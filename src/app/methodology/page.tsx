import Link from 'next/link';
import { categories, comparisons, meta, skills } from '@/lib/data';
import { PageHeader } from '@/components/PageHeader';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
    title: 'How the catalogue is built — SkillAtlas',
    description:
        'The method behind every entry: what counts as a skill, where each number comes from, how entries are ordered, and what this catalogue refuses to guess.',
    path: '/methodology/',
});

const SIGNALS = [
    {
        signal: 'Installs',
        source: 'The install count printed on the skill’s own skills.sh page.',
        note: 'The read date on the entry is the date of that page.',
    },
    {
        signal: 'Weekly installs and change',
        source: 'linkly.ai/skills/trending and openskills.app, where they report it.',
        note: 'Shown only where a source published the figure.',
    },
    {
        signal: 'Repository stars',
        source: 'GitHub API, the repository endpoint.',
        note: 'Read on the same date as the rest of the entry.',
    },
    {
        signal: 'Licence',
        source: 'GitHub licence API, SPDX identifier.',
        note: '“No licence file” means GitHub found none, which means all rights reserved. It is not a guess.',
    },
    {
        signal: 'User opinions',
        source: 'Quoted from the platform post, with a permalink and the score at read time.',
        note: 'Verbatim, with the stance labelled. Never paraphrased into the catalogue’s voice.',
    },
    {
        signal: 'Blind test',
        source: 'skilldemo.ai, where it published a result for that skill.',
        note: 'Absent for most skills, and left absent.',
    },
    {
        signal: 'Screenshot',
        source: 'Captured from the skill’s skills.sh page, or the first real image in its README.',
        note: 'Each one carries its own credit line.',
    },
];

function Section({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
    return (
        <section className="mb-12 grid gap-4 md:grid-cols-[64px_1fr]">
            <p className="ui num text-[13px] text-ink-3 md:pt-2">{n}</p>
            <div className="min-w-0">
                <h2 className="mb-3 text-[22px] leading-tight md:text-[26px]">{title}</h2>
                <div className="max-w-[68ch] space-y-3 text-[15px] leading-[1.75] text-ink-2">{children}</div>
            </div>
        </section>
    );
}

export default function MethodologyPage() {
    const ecosystem = meta.meta.ecosystem_size;
    const compiled = meta.meta.compiled_on;
    const compared = new Set(comparisons.flatMap((c) => c.members)).size;

    return (
        <>
            <PageHeader
                title="How this catalogue is built"
                intro="Every entry is written from sources that state the fact, and every number carries the page it came from and the date it was read. This is the whole method, including the parts it refuses to do."
                meta={`Method · compiled ${compiled}`}
            />

            <Section n="01" title="What counts as an entry">
                <p>
                    An entry is an installable agent skill: a folder that ships a <code className="ui text-[13px]">SKILL.md</code> file
                    with YAML frontmatter, a name and a description, and instructions the agent reads when a task matches. Skills that
                    bundle scripts, references or assets still count.
                </p>
                <p>
                    General AI libraries, MCP servers, prompt collections and frameworks are out of scope, even when they are popular.
                    The public directories report between {ecosystem.indexed_claudeskills_info.toLocaleString('en-US')} and{' '}
                    {ecosystem.tracked_skills_agent2l.toLocaleString('en-US')} skills each. Those are per-directory counts, not one
                    registry, so they are quoted as a range and never added up.
                </p>
            </Section>

            <Section n="02" title="How a skill gets here">
                <p>
                    Two steps, and only the second one puts anything on the site. A scheduled job reads the skills.sh directory and
                    keeps candidates above 50,000 installs. For each one it records what a source states: the install command, the
                    repository, the stars, the licence, the install count and the skill’s own description. It writes a pending row. A
                    pending row never reaches the site.
                </p>
                <p>
                    The entry is then written by hand in the dashboard: what the skill is, when to use it, which category it belongs
                    to, which skills it overlaps with. Publishing is a separate decision, taken after the writing, and only published
                    entries are built into the site.
                </p>
                <p>
                    Nothing is inferred from a skill’s name. Where a field has no source, the entry shows the gap instead of filling it.
                </p>
            </Section>

            <Section n="03" title="Where each number comes from">
                <div className="card overflow-x-auto">
                    <table className="w-full min-w-[640px] border-collapse text-left">
                        <caption className="sr-only">Each signal on an entry, the source it comes from and how it is qualified</caption>
                        <thead>
                            <tr className="border-b border-line text-[12px] uppercase tracking-wide text-ink-3">
                                <th scope="col" className="px-4 py-2.5 font-normal">Signal</th>
                                <th scope="col" className="px-4 py-2.5 font-normal">Where it comes from</th>
                                <th scope="col" className="px-4 py-2.5 font-normal">Qualified how</th>
                            </tr>
                        </thead>
                        <tbody>
                            {SIGNALS.map((s) => (
                                <tr key={s.signal} className="border-b border-line last:border-0 align-top text-[13.5px]">
                                    <th scope="row" className="px-4 py-3 font-normal text-ink">{s.signal}</th>
                                    <td className="px-4 py-3 text-ink-2">{s.source}</td>
                                    <td className="px-4 py-3 text-ink-2">{s.note}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p>
                    The <Link href="/sources/" className="text-accent">sources page</Link> lists every source used, with the date it was
                    read, and the same dates appear on each entry.
                </p>
            </Section>

            <Section n="04" title="How entries are ordered">
                <p>
                    The home page orders entries by a score this catalogue defines, not by a claim about quality:{' '}
                    <span className="num">11 × log10(installs + 1) + 4 × log10(stars + 1) + 2 × (quality signals)</span>, capped at 100.
                    Installs dominate it. That is exactly why the score never appears as a verdict, only as an order.
                </p>
                <p>
                    Install counts are a weak quality signal on their own. An independent blind test of 574 popular skills found{' '}
                    <span className="num">102</span> that beat a no-skill baseline and <span className="num">319</span> that did not
                    (skilldemo.ai, read {compiled}). That is why each entry carries several signals, and why nothing here is called the
                    best skill in its category.
                </p>
            </Section>

            <Section n="05" title="Comparisons">
                <p>
                    Skills are grouped by the job they do, not by category. Every head-to-head is written in both directions: when this
                    one wins, and when the other does. A pair that cannot be stated both ways is not published, and the build rejects
                    it. The {comparisons.length} groups cover {compared} of the {skills.length} entries; the rest have no close
                    alternative in the catalogue yet, and the entry says so rather than inventing one.
                </p>
            </Section>

            <Section n="06" title="What this catalogue will not do">
                <ul className="space-y-2">
                    <li>No invented opinion, generated quote, or blind test result where none was published.</li>
                    <li>No number without the page it came from and the date it was read.</li>
                    <li>No filler for a missing field. The gap stays visible on the entry.</li>
                    <li>No affiliate or referral links. Every outbound link points at the repository, the skill page or the source.</li>
                    <li>No ranking by installs alone, and no category winners.</li>
                </ul>
            </Section>

            <Section n="07" title="Keeping it current">
                <p>
                    Install counts and stars are refreshed when an entry is re-read, and the read date on the entry is the honest
                    answer to how old its numbers are. A change in the catalogue’s database starts a rebuild within about a minute,
                    with a scheduled build as a fallback, so a corrected entry reaches the site without anyone pushing code.
                </p>
            </Section>

            <Section n="08" title="Corrections">
                <p>
                    If a number is wrong, an entry is out of date, or a licence has changed,{' '}
                    <a href="https://github.com/ahmed-esam-llmdev26/skillatlas/issues" target="_blank" rel="noreferrer" className="text-accent">
                        open an issue on the repository
                    </a>{' '}
                    and point at the entry. A correction is applied to the entry with a new read date, not quietly edited in place.
                </p>
            </Section>

            <section className="card p-5">
                <p className="text-[13.5px] leading-6 text-ink-2">
                    This page describes the catalogue as it stands today: {skills.length} entries across {categories.length} categories,{' '}
                    {comparisons.length} comparison groups, {meta.meta.sources_used.length} sources, compiled {compiled}.
                </p>
            </section>
        </>
    );
}
