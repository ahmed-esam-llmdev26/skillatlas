'use client';
import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { Skill } from '@/lib/schema';
import { SkillCard } from './SkillCard';
import { importanceScore, weeklyChange } from '@/lib/rank';
import { EmptyState } from './EmptyState';

type Props = { skills: Skill[]; categories: { id: string; label: string }[] };

const sorts = [
    { id: 'importance', label: 'Importance' },
    { id: 'installs', label: 'Installs' },
    { id: 'trend', label: 'Weekly change' },
    { id: 'name', label: 'Name' },
];

export function SkillsExplorer({ skills, categories }: Props) {
    const params = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();
    const q = params.get('q') ?? '';
    const cat = params.get('cat') ?? '';
    const sort = params.get('sort') ?? 'importance';

    function setParam(key: string, value: string) {
        const next = new URLSearchParams(params.toString());
        if (value) next.set(key, value);
        else next.delete(key);
        router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }

    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();
        const list = skills.filter((s) => {
            const matchesCat = !cat || s.category === cat;
            const hay = `${s.name} ${s.author} ${s.one_liner} ${s.what_it_is}`.toLowerCase();
            return matchesCat && (!needle || hay.includes(needle));
        });
        const sorted = [...list];
        sorted.sort((a, b) => {
            if (sort === 'installs') return b.popularity.installs - a.popularity.installs;
            if (sort === 'trend') return (weeklyChange(b) ?? -Infinity) - (weeklyChange(a) ?? -Infinity);
            if (sort === 'name') return a.name.localeCompare(b.name);
            return importanceScore(b) - importanceScore(a);
        });
        return sorted;
    }, [skills, q, cat, sort]);

    return (
        <div>
            <div className="mb-6 flex flex-col gap-3">
                <label className="sr-only" htmlFor="skill-search">Search skills</label>
                <input
                    id="skill-search"
                    value={q}
                    onChange={(e) => setParam('q', e.target.value)}
                    placeholder="Search name, author or what it does"
                    className="w-full rounded-lg border border-line bg-surface-2 px-3 py-2.5 text-[14px] text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setParam('cat', '')}
                        className={`min-h-[36px] rounded-full border px-3 text-[12px] transition-colors ${cat === '' ? 'border-accent text-accent' : 'border-line text-ink-2 hover:text-ink'}`}
                    >
                        All ({skills.length})
                    </button>
                    {categories.map((c) => {
                        const count = skills.filter((s) => s.category === c.id).length;
                        if (!count) return null;
                        return (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => setParam('cat', cat === c.id ? '' : c.id)}
                                className={`min-h-[36px] rounded-full border px-3 text-[12px] transition-colors ${cat === c.id ? 'border-accent text-accent' : 'border-line text-ink-2 hover:text-ink'}`}
                            >
                                {c.label} ({count})
                            </button>
                        );
                    })}
                    <label className="ml-auto flex items-center gap-2 text-[12px] text-ink-2">
                        Sort
                        <select
                            value={sort}
                            onChange={(e) => setParam('sort', e.target.value)}
                            className="rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:outline-none"
                        >
                            {sorts.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                        </select>
                    </label>
                </div>
            </div>
            <p className="mb-4 text-[12px] text-ink-2">{filtered.length} of {skills.length} skills</p>
            {filtered.length === 0 ? (
                <EmptyState title="No skill matches this filter">Clear the search or pick another category.</EmptyState>
            ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {filtered.map((s) => <SkillCard key={s.id} skill={s} />)}
                </div>
            )}
        </div>
    );
}
