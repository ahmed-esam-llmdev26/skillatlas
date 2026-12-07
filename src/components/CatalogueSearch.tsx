'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SearchRecord, SearchIndex } from '@/lib/search-index';
import { SkillCard } from './SkillCard';
import { EmptyState } from './EmptyState';

type Props = { categories: { id: string; label: string }[] };

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

const bands = [
    { id: 'any', label: 'Any reach', test: () => true },
    { id: '1m', label: '1M+ installs', test: (n: number) => n >= 1_000_000 },
    { id: '100k', label: '100k–1M', test: (n: number) => n >= 100_000 && n < 1_000_000 },
    { id: '10k', label: '10k–100k', test: (n: number) => n >= 10_000 && n < 100_000 },
    { id: 'lt10k', label: 'Under 10k', test: (n: number) => n < 10_000 },
] as const;

export function CatalogueSearch({ categories }: Props) {
    const [q, setQ] = useState('');
    const [cat, setCat] = useState('');
    const [licence, setLicence] = useState('any');
    const [band, setBand] = useState('any');
    const [ready, setReady] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const [records, setRecords] = useState<SearchRecord[] | null>(null);
    const [failed, setFailed] = useState(false);

    // One small index file, fetched once and cached: the page stays the same size as the
    // catalogue grows, and every keystroke filters in memory.
    useEffect(() => {
        let alive = true;
        fetch(`${basePath}/search-index.json`, { cache: 'force-cache' })
            .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
            .then((data: SearchIndex) => {
                if (alive) setRecords(data.skills);
            })
            .catch(() => {
                if (alive) setFailed(true);
            });
        return () => {
            alive = false;
        };
    }, []);

    const all = records ?? [];

    const haystack = useMemo(
        () => all.map((r) => `${r.name} ${r.author} ${r.category} ${r.category_label} ${r.one_liner}`.toLowerCase()),
        [all],
    );
    const licences = useMemo(
        () => Array.from(new Set(all.map((r) => r.licence).filter((v): v is string => Boolean(v)))).sort(),
        [all],
    );
    const withNoLicence = useMemo(() => all.some((r) => !r.licence), [all]);
    const categoryCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const r of all) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
        return counts;
    }, [all]);

    const filtered = useMemo(() => {
        const terms = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
        const inBand = bands.find((b) => b.id === band)?.test ?? (() => true);
        const out: SearchRecord[] = [];
        for (let i = 0; i < all.length; i += 1) {
            const r = all[i];
            if (cat && r.category !== cat) continue;
            if (licence === 'none' ? Boolean(r.licence) : licence !== 'any' && r.licence !== licence) continue;
            if (!inBand(r.installs)) continue;
            if (terms.length && !terms.every((t) => haystack[i].includes(t))) continue;
            out.push(r);
        }
        return out;
    }, [all, haystack, q, cat, licence, band]);

    const dirty = q !== '' || cat !== '' || licence !== 'any' || band !== 'any';

    // The page is prerendered, so a shared address is applied after mount rather than through
    // useSearchParams, which would leave the static HTML holding only a loading line.
    useEffect(() => {
        const sp = new URLSearchParams(window.location.search);
        setQ(sp.get('q') ?? '');
        setCat(sp.get('cat') ?? '');
        setLicence(sp.get('licence') ?? 'any');
        setBand(sp.get('band') ?? 'any');
        setReady(true);
    }, []);

    useEffect(() => {
        if (!ready) return;
        const next = new URLSearchParams();
        if (q.trim()) next.set('q', q.trim());
        if (cat) next.set('cat', cat);
        if (licence !== 'any') next.set('licence', licence);
        if (band !== 'any') next.set('band', band);
        const search = next.toString();
        window.history.replaceState(null, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
    }, [ready, q, cat, licence, band]);

    const reset = useCallback(() => {
        setQ('');
        setCat('');
        setLicence('any');
        setBand('any');
        input.current?.focus();
    }, []);

    return (
        <div>
            <form
                role="search"
                onSubmit={(e) => e.preventDefault()}
                className="rule-heavy pt-3"
                aria-label="Search and filter the catalogue"
            >
                <div>
                    <label htmlFor="catalogue-search" className="mono block text-[11px] uppercase tracking-[0.08em] text-ink-3">
                        Search the catalogue
                    </label>
                    <input
                        id="catalogue-search"
                        ref={input}
                        type="search"
                        value={q}
                        autoComplete="off"
                        onChange={(e) => setQ(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                                if (q) setQ('');
                                else reset();
                            }
                        }}
                        placeholder="Name, author, category, or what it does"
                        className="mt-1 w-full border border-line bg-surface-2 px-3 py-2.5 text-[14px] text-ink placeholder:text-ink-2 focus:border-accent focus:outline-none"
                    />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
                        <button
                            type="button"
                            onClick={() => setCat('')}
                            aria-pressed={cat === ''}
                            className={`min-h-[32px] border px-2.5 text-[12px] transition-colors ${cat === '' ? 'border-accent text-accent' : 'border-line text-ink-2 hover:text-ink'}`}
                        >
                            All ({all.length})
                        </button>
                        {categories.map((c) => {
                            const count = categoryCounts.get(c.id) ?? 0;
                            if (!count) return null;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setCat(cat === c.id ? '' : c.id)}
                                    aria-pressed={cat === c.id}
                                    className={`min-h-[32px] border px-2.5 text-[12px] transition-colors ${cat === c.id ? 'border-accent text-accent' : 'border-line text-ink-2 hover:text-ink'}`}
                                >
                                    {c.label} ({count})
                                </button>
                            );
                        })}
                    </div>

                    <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
                        <label className="ui flex items-center gap-2 text-[12px] text-ink-2">
                            Licence
                            <select
                                value={licence}
                                onChange={(e) => setLicence(e.target.value)}
                                className="border border-line bg-surface-2 px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:outline-none"
                            >
                                <option value="any">Any</option>
                                {licences.map((l) => (
                                    <option key={l} value={l}>
                                        {l}
                                    </option>
                                ))}
                                {withNoLicence ? <option value="none">No licence file</option> : null}
                            </select>
                        </label>
                        <label className="ui flex items-center gap-2 text-[12px] text-ink-2">
                            Reach
                            <select
                                value={band}
                                onChange={(e) => setBand(e.target.value)}
                                className="border border-line bg-surface-2 px-2 py-1.5 text-[12px] text-ink focus:border-accent focus:outline-none"
                            >
                                {bands.map((b) => (
                                    <option key={b.id} value={b.id}>
                                        {b.label}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <button
                            type="button"
                            onClick={reset}
                            disabled={!dirty}
                            className="ui min-h-[32px] border border-line px-2.5 text-[12px] text-ink-2 transition-colors hover:text-ink disabled:opacity-40"
                        >
                            Reset
                        </button>
                    </div>
                </div>
            </form>

            <p role="status" aria-live="polite" className="ui num mb-2 mt-4 text-[12px] text-ink-2">
                {records === null
                    ? failed
                        ? 'The catalogue index could not be loaded. Reload the page to try again.'
                        : 'Loading the catalogue…'
                    : `${filtered.length} of ${records.length} skills${dirty ? ' match these filters' : ''}`}
            </p>

            {records === null ? null : filtered.length === 0 ? (
                <EmptyState title="No skill matches this search">
                    Clear the box or the filters to see the whole catalogue again.
                </EmptyState>
            ) : (
                <div>
                    {filtered.map((r) => (
                        <SkillCard key={r.id} record={r} />
                    ))}
                </div>
            )}
        </div>
    );
}
