'use client';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseReady } from '@/lib/supabase';

type Row = {
    id: string;
    name: string;
    author: string;
    category: string;
    one_liner: string;
    what_it_is: string;
    use_when: string;
    install: string;
    status: 'published' | 'pending' | 'retired';
    links: { repo?: string };
    popularity: { installs?: number; installs_weekly?: number; source?: string; checked_on?: string };
    trend?: { direction: 'up' | 'steady' | 'flat' | 'down'; note?: string };
    license: { spdx?: string | null } | null;
};

const blank: Row = {
    id: '',
    name: '',
    author: '',
    category: 'discovery',
    one_liner: '',
    what_it_is: '',
    use_when: '',
    install: 'npx skills add ',
    status: 'pending',
    links: { repo: '' },
    popularity: { installs: 0, source: '', checked_on: today() },
    trend: { direction: 'steady' },
    license: null,
};

function today() {
    return new Date().toISOString().slice(0, 10);
}

export default function AdminPage() {
    const [session, setSession] = useState<Session | null>(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [rows, setRows] = useState<Row[]>([]);
    const [draft, setDraft] = useState<Row | null>(null);
    const [note, setNote] = useState<string | null>(null);

    useEffect(() => {
        if (!supabase) return;
        supabase.auth.getSession().then(({ data }) => setSession(data.session));
        const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
        return () => sub.subscription.unsubscribe();
    }, []);

    useEffect(() => {
        if (!session || !supabase) return;
        void load();
    }, [session]);

    async function load() {
        if (!supabase) return;
        const { data, error: err } = await supabase.from('skills').select('*').order('name');
        if (err) setError(err.message);
        else setRows(data as Row[]);
    }

    async function signIn(e: React.FormEvent) {
        e.preventDefault();
        if (!supabase) return;
        setError(null);
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) setError(err.message);
    }

    function requiredMissing(r: Row) {
        const out: string[] = [];
        if (!r.id.trim()) out.push('id');
        if (!r.name?.trim()) out.push('name');
        if (!r.author?.trim()) out.push('author');
        if (!r.category?.trim()) out.push('category');
        if (!r.one_liner?.trim()) out.push('one liner');
        if (!r.what_it_is?.trim()) out.push('what it is');
        if (!r.use_when?.trim()) out.push('use it when');
        if (!r.install?.trim().startsWith('npx skills add ')) out.push('install command (must start with npx skills add)');
        if (!r.links?.repo?.trim()) out.push('repository URL');
        if (!r.popularity?.source?.trim()) out.push('popularity source');
        if (!r.popularity?.checked_on?.trim()) out.push('popularity checked on');
        if (!r.trend?.direction) out.push('trend');
        return out;
    }

    async function save() {
        if (!supabase || !draft) return;
        setError(null);
        if (draft.status === 'published') {
            const missing = requiredMissing(draft);
            if (missing.length) {
                setError(`Cannot publish yet: ${missing.join(', ')}. Save it as pending and finish those fields.`);
                return;
            }
        }
        const payload = { ...draft, source_key: draft.links?.repo ? `${draft.links.repo.replace('https://github.com/', '')}#${draft.id}` : draft.id };
        const { error: err } = await supabase.from('skills').upsert(payload, { onConflict: 'id' });
        if (err) setError(err.message);
        else {
            setNote(`Saved ${draft.name || draft.id}. The site picks it up on the next build.`);
            setDraft(null);
            await load();
        }
    }

    async function setStatus(row: Row, status: Row['status']) {
        if (!supabase) return;
        const { error: err } = await supabase.from('skills').update({ status }).eq('id', row.id);
        if (err) setError(err.message);
        else {
            setNote(`${row.name} is now ${status}.`);
            await load();
        }
    }

    if (!supabaseReady) {
        return <p className="ui text-[14px]">Supabase environment variables are missing in this build.</p>;
    }

    if (!session) {
        return (
            <div className="max-w-[380px]">
                <h1 className="text-[30px]">Sign in</h1>
                <p className="mt-2 text-[14px] text-ink-2">Admin access to the catalogue. Email and password only.</p>
                <form onSubmit={signIn} className="mt-6 space-y-3">
                    <label className="block">
                        <span className="ui text-[12px] text-ink-2">Email</span>
                        <input
                            type="email"
                            required
                            autoComplete="username"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                        />
                    </label>
                    <label className="block">
                        <span className="ui text-[12px] text-ink-2">Password</span>
                        <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                        />
                    </label>
                    <button type="submit" className="ui border border-ink px-4 py-2 text-[13px] hover:bg-surface-2">
                        Sign in
                    </button>
                    {error ? <p className="text-[13px] text-danger">{error}</p> : null}
                </form>
            </div>
        );
    }

    return (
        <div>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h1 className="text-[32px]">Catalogue admin</h1>
                <div className="flex items-center gap-4">
                    <span className="ui text-[12px] text-ink-3">{session.user.email}</span>
                    <button type="button" onClick={() => supabase?.auth.signOut()} className="ui text-[12px] underline">
                        Sign out
                    </button>
                </div>
            </div>

            {note ? <p className="mt-3 text-[13px] text-accent">{note}</p> : null}
            {error ? <p className="mt-3 text-[13px] text-danger">{error}</p> : null}

            <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => setDraft({ ...blank })} className="ui border border-ink px-3 py-1.5 text-[13px] hover:bg-surface-2">
                    Add entry
                </button>
                <button type="button" onClick={() => void load()} className="ui border border-line px-3 py-1.5 text-[13px] hover:bg-surface-2">
                    Refresh
                </button>
            </div>

            <table className="mt-6 w-full border-collapse text-left">
                <thead>
                    <tr className="ui border-b border-ink text-[12px] text-ink-2">
                        <th scope="col" className="py-2 pr-4 font-normal">Name</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Category</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Installs</th>
                        <th scope="col" className="py-2 font-normal">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.id} className="border-b border-line text-[13.5px]">
                            <td className="py-2 pr-4">{r.name}</td>
                            <td className="py-2 pr-4 text-ink-2">{r.category}</td>
                            <td className="py-2 pr-4 text-ink-2">{r.status}</td>
                            <td className="num py-2 pr-4">{r.popularity?.installs?.toLocaleString('en-US') ?? '—'}</td>
                            <td className="py-2">
                                <button type="button" onClick={() => setDraft(r)} className="ui mr-3 text-[12.5px] underline">
                                    Edit
                                </button>
                                {r.status !== 'retired' ? (
                                    <button type="button" onClick={() => void setStatus(r, 'retired')} className="ui text-[12.5px] text-danger underline">
                                        Retire
                                    </button>
                                ) : (
                                    <button type="button" onClick={() => void setStatus(r, 'published')} className="ui text-[12.5px] underline">
                                        Restore
                                    </button>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {draft ? (
                <section className="mt-10 max-w-[640px]">
                    <h2 className="text-[22px]">{rows.some((r) => r.id === draft.id) ? `Edit ${draft.id}` : 'New entry'}</h2>
                    <div className="mt-4 grid gap-3">
                        {(
                            [
                                ['id', 'ID (kebab-case)'],
                                ['name', 'Name'],
                                ['author', 'Author'],
                                ['category', 'Category'],
                                ['one_liner', 'One liner'],
                                ['what_it_is', 'What it is'],
                                ['use_when', 'Use it when'],
                                ['install', 'Install command'],
                            ] as const
                        ).map(([field, label]) => (
                            <label key={field} className="block">
                                <span className="ui text-[12px] text-ink-2">{label}</span>
                                <input
                                    value={(draft[field] as string) ?? ''}
                                    onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                />
                            </label>
                        ))}
                        <label className="block">
                            <span className="ui text-[12px] text-ink-2">Repository URL</span>
                            <input
                                value={draft.links?.repo ?? ''}
                                onChange={(e) => setDraft({ ...draft, links: { ...draft.links, repo: e.target.value } })}
                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                            />
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block">
                                <span className="ui text-[12px] text-ink-2">Installs</span>
                                <input
                                    type="number"
                                    value={draft.popularity?.installs ?? 0}
                                    onChange={(e) => setDraft({ ...draft, popularity: { ...draft.popularity, installs: Number(e.target.value) } })}
                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                />
                            </label>
                            <label className="block">
                                <span className="ui text-[12px] text-ink-2">Installs this week</span>
                                <input
                                    type="number"
                                    value={draft.popularity?.installs_weekly ?? 0}
                                    onChange={(e) => setDraft({ ...draft, popularity: { ...draft.popularity, installs_weekly: Number(e.target.value) } })}
                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                />
                            </label>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <label className="block">
                                <span className="ui text-[12px] text-ink-2">Popularity source</span>
                                <input
                                    value={draft.popularity?.source ?? ''}
                                    placeholder="where the install count came from"
                                    onChange={(e) => setDraft({ ...draft, popularity: { ...draft.popularity, source: e.target.value } })}
                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                />
                            </label>
                            <label className="block">
                                <span className="ui text-[12px] text-ink-2">Count checked on</span>
                                <input
                                    type="date"
                                    value={draft.popularity?.checked_on ?? ''}
                                    onChange={(e) => setDraft({ ...draft, popularity: { ...draft.popularity, checked_on: e.target.value } })}
                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                />
                            </label>
                        </div>
                        <label className="block">
                            <span className="ui text-[12px] text-ink-2">Trend</span>
                            <select
                                value={draft.trend?.direction ?? 'steady'}
                                onChange={(e) => setDraft({ ...draft, trend: { ...draft.trend, direction: e.target.value as 'up' | 'steady' | 'flat' | 'down' } })}
                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                            >
                                <option value="up">up</option>
                                <option value="steady">steady</option>
                                <option value="flat">flat</option>
                                <option value="down">down</option>
                            </select>
                        </label>
                        <label className="block">
                            <span className="ui text-[12px] text-ink-2">Status</span>
                            <select
                                value={draft.status}
                                onChange={(e) => setDraft({ ...draft, status: e.target.value as Row['status'] })}
                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                            >
                                <option value="published">published</option>
                                <option value="pending">pending</option>
                                <option value="retired">retired</option>
                            </select>
                        </label>
                    </div>
                    <div className="mt-4 flex gap-3">
                        <button type="button" onClick={() => void save()} className="ui border border-ink px-4 py-2 text-[13px] hover:bg-surface-2">
                            Save
                        </button>
                        <button type="button" onClick={() => setDraft(null)} className="ui border border-line px-4 py-2 text-[13px]">
                            Cancel
                        </button>
                    </div>
                </section>
            ) : null}
        </div>
    );
}
