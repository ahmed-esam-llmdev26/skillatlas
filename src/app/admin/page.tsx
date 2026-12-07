'use client';
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseReady } from '@/lib/supabase';

type Status = 'published' | 'pending' | 'retired';
type Trend = 'up' | 'steady' | 'flat' | 'down';
type Stance = 'positive' | 'negative' | 'mixed' | 'caution';

type Opinion = {
    quote: string;
    author: string;
    platform: string;
    url: string;
    score_at_read?: number | null;
    stance: Stance;
    scope_note?: string;
};

type Row = {
    id: string;
    name: string;
    author: string;
    category: string;
    one_liner: string;
    what_it_is: string;
    use_when: string;
    install: string;
    status: Status;
    links: { repo?: string; skill_page?: string; docs?: string; registry?: string };
    popularity: {
        installs?: number;
        installs_weekly?: number;
        installs_last_week?: number;
        weekly_change_pct?: number;
        repo_stars?: number;
        source?: string;
        checked_on?: string;
    };
    trend: { direction: Trend; note?: string };
    license: { spdx: string | null; scope: string; source: string; checked_on: string; note?: string } | null;
    media: { screenshot: string; alt: string; credit?: string } | null;
    opinions: Opinion[];
};

type Build = {
    id: string;
    skill_id: string;
    title: string;
    builder: string;
    url: string | null;
    screenshot: string | null;
    kind: 'author-demo' | 'independent';
    permission: 'granted' | 'pending' | 'denied';
    note: string | null;
    status: Status;
    created_at?: string;
};

const blankBuild: Build = {
    id: '',
    skill_id: '',
    title: '',
    builder: '',
    url: '',
    screenshot: '',
    kind: 'independent',
    permission: 'pending',
    note: '',
    status: 'pending',
};

function today() {
    return new Date().toISOString().slice(0, 10);
}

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
    media: null,
    opinions: [],
};

const blankOpinion: Opinion = { quote: '', author: '', platform: '', url: '', stance: 'positive' };

type Pair = { a: string; b: string; use_a_when: string; use_b_when: string };
type Comparison = { group: string; members: string[]; pairs: Pair[]; verdict: string; status: Status };

const blankComparison: Comparison = { group: '', members: [], pairs: [], verdict: '', status: 'pending' };

const statusLabel: Record<Status, string> = { published: 'published', pending: 'draft', retired: 'retired' };

/** A figure with no read date, or one read more than a month ago, is not a current figure. */
function staleSince(checkedOn?: string) {
    if (!checkedOn) return true;
    const then = new Date(`${checkedOn}T00:00:00Z`).getTime();
    if (Number.isNaN(then)) return true;
    return Date.now() - then > 30 * 24 * 60 * 60 * 1000;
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
    if (!r.popularity?.checked_on?.trim()) out.push('popularity read date');
    if (!r.trend?.direction) out.push('trend');
    if (!r.media?.screenshot?.trim()) out.push('screenshot');
    if (!r.media?.alt?.trim()) out.push('screenshot alt text');
    const licenceTouched = Boolean(r.license && (r.license.spdx || r.license.scope || r.license.source));
    if (licenceTouched) {
        if (!r.license?.scope?.trim()) out.push('licence scope');
        if (!r.license?.source?.trim()) out.push('licence source');
        if (!r.license?.checked_on?.trim()) out.push('licence read date');
    }
    r.opinions.forEach((o, i) => {
        if (!o.quote?.trim()) out.push(`opinion ${i + 1} quote`);
        if (!o.author?.trim()) out.push(`opinion ${i + 1} author`);
        if (!o.platform?.trim()) out.push(`opinion ${i + 1} platform`);
        if (!o.url?.trim()) out.push(`opinion ${i + 1} url`);
    });
    return out;
}

/** Postgres stores "absent" as null and the site reads an empty string as a value, so strip both. */
function clean(payload: Row) {
    const links: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload.links ?? {})) {
        if (typeof v === 'string' && v.trim()) links[k] = v.trim();
    }
    const opinions = payload.opinions
        .filter((o) => o.quote?.trim() && o.author?.trim())
        .map((o) => {
            const next: Record<string, unknown> = {
                quote: o.quote.trim(),
                author: o.author.trim(),
                platform: o.platform.trim(),
                url: o.url.trim(),
                stance: o.stance,
            };
            if (typeof o.score_at_read === 'number' && !Number.isNaN(o.score_at_read)) next.score_at_read = o.score_at_read;
            if (o.scope_note?.trim()) next.scope_note = o.scope_note.trim();
            return next;
        });
    const licence = payload.license;
    const licenceTouched = Boolean(licence && (licence.spdx || licence.scope || licence.source));
    return {
        ...payload,
        links,
        opinions,
        license: licenceTouched && licence ? { ...licence, spdx: licence.spdx?.trim() ? licence.spdx.trim() : null } : null,
        media: payload.media?.screenshot?.trim() ? payload.media : null,
        source_key: payload.links?.repo
            ? `${payload.links.repo.replace('https://github.com/', '')}#${payload.id}`
            : payload.id,
    };
}

function Field({
    label,
    value,
    onChange,
    hint,
    type = 'text',
    placeholder,
}: {
    label: string;
    value: string | number;
    onChange: (v: string) => void;
    hint?: string;
    type?: string;
    placeholder?: string;
}) {
    return (
        <label className="block">
            <span className="ui text-[12px] text-ink-2">{label}</span>
            <input
                type={type}
                value={value}
                placeholder={placeholder}
                onChange={(e) => onChange(e.target.value)}
                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
            />
            {hint ? <span className="ui mt-1 block text-[11px] text-ink-3">{hint}</span> : null}
        </label>
    );
}

function Area({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
    return (
        <label className="block">
            <span className="ui text-[12px] text-ink-2">{label}</span>
            <textarea
                value={value}
                rows={3}
                onChange={(e) => onChange(e.target.value)}
                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
            />
            {hint ? <span className="ui mt-1 block text-[11px] text-ink-3">{hint}</span> : null}
        </label>
    );
}

export default function AdminPage() {
    const [session, setSession] = useState<Session | null>(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [rows, setRows] = useState<Row[]>([]);
    const [draft, setDraft] = useState<Row | null>(null);
    const [note, setNote] = useState<string | null>(null);
    const [comparisons, setComparisons] = useState<Comparison[]>([]);
    const [compDraft, setCompDraft] = useState<Comparison | null>(null);
    const [builds, setBuilds] = useState<Build[]>([]);
    const [buildDraft, setBuildDraft] = useState<Build | null>(null);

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
        const { data: comps } = await supabase.from('comparisons').select('*').order('group');
        if (comps) setComparisons(comps as Comparison[]);
        const { data: blds } = await supabase.from('builds').select('*').order('created_at', { ascending: false });
        if (blds) setBuilds(blds as Build[]);
        const { data, error: err } = await supabase.from('skills').select('*').order('name');
        if (err) setError(err.message);
        else
            setRows(
                (data as Row[]).map((r) => ({
                    ...r,
                    opinions: Array.isArray(r.opinions) ? r.opinions : [],
                    trend: r.trend ?? { direction: 'steady' },
                })),
            );
    }

    async function signIn(e: React.FormEvent) {
        e.preventDefault();
        if (!supabase) return;
        setError(null);
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) setError(err.message);
    }

    async function save() {
        if (!supabase || !draft) return;
        setError(null);
        if (draft.status === 'published') {
            const missing = requiredMissing(draft);
            if (missing.length) {
                setError(`Not published yet, missing: ${missing.join(', ')}. Save it as a draft instead.`);
                return;
            }
        }
        const { error: err } = await supabase.from('skills').upsert(clean(draft), { onConflict: 'id' });
        if (err) setError(err.message);
        else {
            setNote(
                `${draft.name || draft.id} saved as ${statusLabel[draft.status]}. ${
                    draft.status === 'published' ? 'The site picks it up on the next build.' : 'It stays off the site until it is published.'
                }`,
            );
            setDraft(null);
            await load();
        }
    }

    async function saveBuild() {
        if (!supabase || !buildDraft) return;
        setError(null);
        const title = buildDraft.title.trim();
        const builder = buildDraft.builder.trim();
        const skill = buildDraft.skill_id.trim();
        if (!title || !builder || !skill) {
            setError('A build needs a title, a builder and the skill it used.');
            return;
        }
        if (!rows.some((r) => r.id === skill)) {
            setError(`${skill} is not an entry in the catalogue. Pick the skill from the list.`);
            return;
        }
        const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const id = buildDraft.id || `${skill}--${slug}`;
        const payload = {
            id,
            skill_id: skill,
            title,
            builder,
            url: buildDraft.url?.trim() || null,
            screenshot: buildDraft.screenshot?.trim() || null,
            kind: buildDraft.kind,
            permission: buildDraft.permission,
            note: buildDraft.note?.trim() || null,
            status: buildDraft.status,
        };
        const { error: err } = await supabase.from('builds').upsert(payload, { onConflict: 'id' });
        if (err) setError(err.message);
        else {
            setNote(`${title} saved as ${statusLabel[buildDraft.status]}. It appears in the gallery only when it is published and permission is granted.`);
            setBuildDraft(null);
            await load();
        }
    }

    async function uploadShot(file?: File) {
        if (!supabase || !buildDraft || !file) return;
        setError(null);
        const { data: sess } = await supabase.auth.getSession();
        const token = sess.session?.access_token;
        const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
        if (!token || !base) {
            setError('Not signed in, so the upload was refused.');
            return;
        }
        const ext = (file.name.split('.').pop() || 'png').toLowerCase();
        const key = `gallery/${buildDraft.skill_id || 'build'}-${Date.now()}.${ext}`;
        const bytes = await file.arrayBuffer();
        let res: Response;
        try {
            res = await fetch(`${base}/storage/v1/object/${key}`, {
                method: 'POST',
                headers: {
                    authorization: `Bearer ${token}`,
                    'content-type': file.type || 'image/png',
                },
                body: bytes,
            });
        } catch (err) {
            setError(`Upload failed before the request left: ${(err as Error).message}`);
            return;
        }
        if (!res.ok) {
            setError(`Upload failed: ${res.status} ${(await res.text()).slice(0, 140)}`);
            return;
        }
        setBuildDraft({ ...buildDraft, screenshot: `${base}/storage/v1/object/public/${key}` });
        setNote('Screenshot uploaded. Save the build to keep it.');
    }

    async function setBuildStatus(build: Build, status: Status) {
        if (!supabase) return;
        const { error: err } = await supabase.from('builds').update({ status }).eq('id', build.id);
        if (err) setError(err.message);
        else {
            setNote(`${build.title} is now ${statusLabel[status]}.`);
            await load();
        }
    }

    async function removeBuild(build: Build) {
        if (!supabase) return;
        const { error: err } = await supabase.from('builds').delete().eq('id', build.id);
        if (err) setError(err.message);
        else {
            setNote(`${build.title} removed from the gallery table.`);
            await load();
        }
    }

    async function saveComparison() {
        if (!supabase || !compDraft) return;
        setError(null);
        const pairs = compDraft.pairs.filter((p) => p.a && p.b && p.a !== p.b && p.use_a_when.trim() && p.use_b_when.trim());
        if (!/^[a-z0-9][a-z0-9-]*$/.test(compDraft.group)) {
            setError('Group id must be lowercase kebab-case.');
            return;
        }
        if (pairs.length === 0) {
            setError('A comparison needs at least one pair with both lines filled in.');
            return;
        }
        if (!compDraft.verdict.trim()) {
            setError('A comparison needs a verdict.');
            return;
        }
        const members: string[] = [];
        for (const p of pairs) for (const id of [p.a, p.b]) if (!members.includes(id)) members.push(id);
        const payload = { group: compDraft.group, members, pairs, verdict: compDraft.verdict.trim(), status: compDraft.status };
        const { error: err } = await supabase.from('comparisons').upsert(payload, { onConflict: 'group' });
        if (err) setError(err.message);
        else {
            setNote(`${payload.group} saved with ${pairs.length} head-to-heads.`);
            setCompDraft(null);
            await load();
        }
    }

    async function setStatus(row: Row, status: Status) {
        if (!supabase) return;
        const { error: err } = await supabase.from('skills').update({ status }).eq('id', row.id);
        if (err) setError(err.message);
        else {
            setNote(`${row.name} is now ${statusLabel[status]}.`);
            await load();
        }
    }

    function patch(next: Partial<Row>) {
        setDraft((d) => (d ? { ...d, ...next } : d));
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
                <span className="ui self-center text-[12px] text-ink-3">
                    {rows.filter((r) => r.status === 'published').length} published ·{' '}
                    {rows.filter((r) => r.status === 'pending').length} draft · {rows.filter((r) => r.status === 'retired').length} retired
                </span>
            </div>

            {rows.some((r) => r.status === 'pending') ? (
                <section className="mt-8 border border-line p-4">
                    <h2 className="text-[18px]">Queue</h2>
                    <p className="ui mt-1 text-[12px] text-ink-3">
                        Found by the hourly job, waiting for someone to finish them. They stay off the site until published.
                    </p>
                    <ul className="mt-3 grid gap-2">
                        {rows
                            .filter((r) => r.status === 'pending')
                            .map((r) => (
                                <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 text-[13.5px]">
                                    <span>
                                        {r.name || r.id} <span className="ui text-[12px] text-ink-3">{r.author}</span>
                                    </span>
                                    <span className="flex gap-3">
                                        <button type="button" onClick={() => setDraft({ ...blank, ...r })} className="ui text-[12.5px] underline">
                                            Finish it
                                        </button>
                                        <button type="button" onClick={() => void setStatus(r, 'published')} className="ui text-[12.5px] underline">
                                            Publish
                                        </button>
                                        <button type="button" onClick={() => void setStatus(r, 'retired')} className="ui text-[12.5px] text-danger underline">
                                            Drop
                                        </button>
                                    </span>
                                </li>
                            ))}
                    </ul>
                </section>
            ) : null}

            <table className="mt-6 w-full border-collapse text-left">
                <thead>
                    <tr className="ui border-b border-ink text-[12px] text-ink-2">
                        <th scope="col" className="py-2 pr-4 font-normal">Name</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Category</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Installs</th>
                        <th scope="col" className="py-2 pr-4 font-normal">Figures</th>
                        <th scope="col" className="py-2 font-normal">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.id} className="border-b border-line text-[13.5px]">
                            <td className="py-2 pr-4">{r.name}</td>
                            <td className="py-2 pr-4 text-ink-2">{r.category}</td>
                            <td className="py-2 pr-4 text-ink-2">{statusLabel[r.status]}</td>
                            <td className="num py-2 pr-4">{r.popularity?.installs?.toLocaleString('en-US') ?? '—'}</td>
                            <td className="py-2 pr-4">
                                {staleSince(r.popularity?.checked_on) ? (
                                    <span className="ui text-[11.5px] text-danger">stale</span>
                                ) : (
                                    <span className="ui text-[11.5px] text-ink-3">{r.popularity?.checked_on}</span>
                                )}
                            </td>
                            <td className="py-2">
                                <button type="button" onClick={() => setDraft({ ...blank, ...r })} className="ui mr-3 text-[12.5px] underline">
                                    Edit
                                </button>
                                {r.status === 'pending' ? (
                                    <button type="button" onClick={() => void setStatus(r, 'published')} className="ui mr-3 text-[12.5px] underline">
                                        Publish
                                    </button>
                                ) : null}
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
                <section className="mt-10 max-w-[680px]">
                    <h2 className="text-[22px]">{rows.some((r) => r.id === draft.id) ? `Edit ${draft.id}` : 'New entry'}</h2>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Entry</h3>
                    <div className="mt-2 grid gap-3">
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="ID (kebab-case)" value={draft.id} onChange={(v) => patch({ id: v })} />
                            <Field label="Name" value={draft.name} onChange={(v) => patch({ name: v })} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field label="Author" value={draft.author} onChange={(v) => patch({ author: v })} />
                            <Field label="Category" value={draft.category} onChange={(v) => patch({ category: v })} />
                        </div>
                        <Field label="One liner" value={draft.one_liner} onChange={(v) => patch({ one_liner: v })} />
                        <Area label="What it is" value={draft.what_it_is} onChange={(v) => patch({ what_it_is: v })} />
                        <Area label="Use it when" value={draft.use_when} onChange={(v) => patch({ use_when: v })} />
                        <Field label="Install command" value={draft.install} onChange={(v) => patch({ install: v })} />
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Links</h3>
                    <div className="mt-2 grid gap-3">
                        <Field label="Repository URL" value={draft.links?.repo ?? ''} onChange={(v) => patch({ links: { ...draft.links, repo: v } })} />
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Skill page (optional)"
                                value={draft.links?.skill_page ?? ''}
                                onChange={(v) => patch({ links: { ...draft.links, skill_page: v } })}
                            />
                            <Field label="Docs (optional)" value={draft.links?.docs ?? ''} onChange={(v) => patch({ links: { ...draft.links, docs: v } })} />
                        </div>
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Popularity, with its source</h3>
                    <div className="mt-2 grid gap-3">
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Installs"
                                type="number"
                                value={draft.popularity?.installs ?? 0}
                                onChange={(v) => patch({ popularity: { ...draft.popularity, installs: Number(v) } })}
                            />
                            <Field
                                label="Installs this week"
                                type="number"
                                value={draft.popularity?.installs_weekly ?? 0}
                                onChange={(v) => patch({ popularity: { ...draft.popularity, installs_weekly: Number(v) } })}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Repo stars (optional)"
                                type="number"
                                value={draft.popularity?.repo_stars ?? ''}
                                onChange={(v) => patch({ popularity: { ...draft.popularity, repo_stars: v === '' ? undefined : Number(v) } })}
                            />
                            <Field
                                label="Weekly change % (optional)"
                                type="number"
                                value={draft.popularity?.weekly_change_pct ?? ''}
                                onChange={(v) => patch({ popularity: { ...draft.popularity, weekly_change_pct: v === '' ? undefined : Number(v) } })}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Count came from"
                                value={draft.popularity?.source ?? ''}
                                placeholder="page or endpoint the number was read from"
                                onChange={(v) => patch({ popularity: { ...draft.popularity, source: v } })}
                            />
                            <Field
                                label="Read on"
                                type="date"
                                value={draft.popularity?.checked_on ?? ''}
                                hint={staleSince(draft.popularity?.checked_on) ? 'older than 30 days, flag it when you refresh' : undefined}
                                onChange={(v) => patch({ popularity: { ...draft.popularity, checked_on: v } })}
                            />
                        </div>
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Trend</h3>
                    <div className="mt-2 grid gap-3">
                        <label className="block">
                            <span className="ui text-[12px] text-ink-2">Direction</span>
                            <select
                                value={draft.trend?.direction ?? 'steady'}
                                onChange={(e) => patch({ trend: { ...draft.trend, direction: e.target.value as Trend } })}
                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                            >
                                <option value="up">up</option>
                                <option value="steady">steady</option>
                                <option value="flat">flat</option>
                                <option value="down">down</option>
                            </select>
                        </label>
                        <Field label="Trend note (optional)" value={draft.trend?.note ?? ''} onChange={(v) => patch({ trend: { ...draft.trend, note: v } })} />
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Licence</h3>
                    <p className="ui mt-1 text-[11.5px] text-ink-3">
                        Leave the SPDX field empty when no licence file was found; the site states that rather than guessing.
                    </p>
                    <div className="mt-2 grid gap-3">
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="SPDX"
                                value={draft.license?.spdx ?? ''}
                                placeholder="MIT, Apache-2.0, or empty"
                                onChange={(v) =>
                                    patch({
                                        license: {
                                            spdx: v,
                                            scope: draft.license?.scope ?? '',
                                            source: draft.license?.source ?? '',
                                            checked_on: draft.license?.checked_on ?? today(),
                                            note: draft.license?.note,
                                        },
                                    })
                                }
                            />
                            <Field
                                label="Scope"
                                value={draft.license?.scope ?? ''}
                                placeholder="what the licence covers"
                                onChange={(v) =>
                                    patch({
                                        license: {
                                            spdx: draft.license?.spdx ?? '',
                                            scope: v,
                                            source: draft.license?.source ?? '',
                                            checked_on: draft.license?.checked_on ?? today(),
                                            note: draft.license?.note,
                                        },
                                    })
                                }
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Licence source"
                                value={draft.license?.source ?? ''}
                                onChange={(v) =>
                                    patch({
                                        license: {
                                            spdx: draft.license?.spdx ?? '',
                                            scope: draft.license?.scope ?? '',
                                            source: v,
                                            checked_on: draft.license?.checked_on ?? today(),
                                            note: draft.license?.note,
                                        },
                                    })
                                }
                            />
                            <Field
                                label="Licence read on"
                                type="date"
                                value={draft.license?.checked_on ?? ''}
                                onChange={(v) =>
                                    patch({
                                        license: {
                                            spdx: draft.license?.spdx ?? '',
                                            scope: draft.license?.scope ?? '',
                                            source: draft.license?.source ?? '',
                                            checked_on: v,
                                            note: draft.license?.note,
                                        },
                                    })
                                }
                            />
                        </div>
                        <Field
                            label="Licence note (optional)"
                            value={draft.license?.note ?? ''}
                            onChange={(v) =>
                                patch({
                                    license: {
                                        spdx: draft.license?.spdx ?? '',
                                        scope: draft.license?.scope ?? '',
                                        source: draft.license?.source ?? '',
                                        checked_on: draft.license?.checked_on ?? today(),
                                        note: v,
                                    },
                                })
                            }
                        />
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Screenshot</h3>
                    <div className="mt-2 grid gap-3">
                        <Field
                            label="Image path"
                            value={draft.media?.screenshot ?? ''}
                            placeholder="/shots/<file>.png"
                            hint="the file has to exist under public/ before the build"
                            onChange={(v) => patch({ media: { screenshot: v, alt: draft.media?.alt ?? '', credit: draft.media?.credit } })}
                        />
                        <div className="grid grid-cols-2 gap-3">
                            <Field
                                label="Alt text"
                                value={draft.media?.alt ?? ''}
                                onChange={(v) => patch({ media: { screenshot: draft.media?.screenshot ?? '', alt: v, credit: draft.media?.credit } })}
                            />
                            <Field
                                label="Credit (optional)"
                                value={draft.media?.credit ?? ''}
                                onChange={(v) => patch({ media: { screenshot: draft.media?.screenshot ?? '', alt: draft.media?.alt ?? '', credit: v } })}
                            />
                        </div>
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">What people said</h3>
                    <div className="mt-2 grid gap-4">
                        {draft.opinions.length === 0 ? <p className="ui text-[12px] text-ink-3">No quotes yet. The site says so instead of inventing one.</p> : null}
                        {draft.opinions.map((o, i) => (
                            <div key={i} className="border border-line p-3">
                                <div className="flex items-baseline justify-between">
                                    <span className="ui text-[11.5px] text-ink-3">Quote {i + 1}</span>
                                    <button
                                        type="button"
                                        onClick={() => patch({ opinions: draft.opinions.filter((_, j) => j !== i) })}
                                        className="ui text-[11.5px] text-danger underline"
                                    >
                                        Remove
                                    </button>
                                </div>
                                <div className="mt-2 grid gap-2">
                                    <Area
                                        label="Quote"
                                        value={o.quote}
                                        onChange={(v) => patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, quote: v } : x)) })}
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <Field
                                            label="Author"
                                            value={o.author}
                                            onChange={(v) => patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, author: v } : x)) })}
                                        />
                                        <Field
                                            label="Platform"
                                            value={o.platform}
                                            onChange={(v) => patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, platform: v } : x)) })}
                                        />
                                    </div>
                                    <Field
                                        label="URL"
                                        value={o.url}
                                        onChange={(v) => patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, url: v } : x)) })}
                                    />
                                    <div className="grid grid-cols-2 gap-2">
                                        <label className="block">
                                            <span className="ui text-[12px] text-ink-2">Stance</span>
                                            <select
                                                value={o.stance}
                                                onChange={(e) =>
                                                    patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, stance: e.target.value as Stance } : x)) })
                                                }
                                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                            >
                                                <option value="positive">positive</option>
                                                <option value="negative">negative</option>
                                                <option value="mixed">mixed</option>
                                                <option value="caution">caution</option>
                                            </select>
                                        </label>
                                        <Field
                                            label="Scope note (optional)"
                                            value={o.scope_note ?? ''}
                                            onChange={(v) => patch({ opinions: draft.opinions.map((x, j) => (j === i ? { ...x, scope_note: v } : x)) })}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                        <button
                            type="button"
                            onClick={() => patch({ opinions: [...draft.opinions, { ...blankOpinion }] })}
                            className="ui w-fit border border-line px-3 py-1.5 text-[12.5px] hover:bg-surface-2"
                        >
                            Add a quote
                        </button>
                    </div>

                    <h3 className="ui mt-6 text-[12px] uppercase tracking-[0.08em] text-ink-3">Status</h3>
                    <div className="mt-2">
                        <label className="block">
                            <span className="ui text-[12px] text-ink-2">Where this entry stands</span>
                            <select
                                value={draft.status}
                                onChange={(e) => patch({ status: e.target.value as Status })}
                                className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                            >
                                <option value="pending">draft, kept off the site</option>
                                <option value="published">published</option>
                                <option value="retired">retired</option>
                            </select>
                        </label>
                    </div>

                    <div className="mt-5 flex gap-3">
                        <button type="button" onClick={() => void save()} className="ui border border-ink px-4 py-2 text-[13px] hover:bg-surface-2">
                            Save
                        </button>
                        <button type="button" onClick={() => setDraft(null)} className="ui border border-line px-4 py-2 text-[13px]">
                            Cancel
                        </button>
                    </div>
                </section>
            ) : null}

            <section className="mt-12">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="text-[22px]">Comparisons</h2>
                    <button
                        type="button"
                        onClick={() => setCompDraft({ ...blankComparison })}
                        className="ui border border-ink px-3 py-1.5 text-[13px] hover:bg-surface-2"
                    >
                        New group
                    </button>
                </div>
                <p className="ui mt-1 text-[12px] text-ink-3">
                    Every head-to-head is two-sided: what makes you pick one, and what makes you pick the other.
                </p>

                <table className="mt-4 w-full border-collapse text-left">
                    <thead>
                        <tr className="ui border-b border-ink text-[12px] text-ink-2">
                            <th scope="col" className="py-2 pr-4 font-normal">Group</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Members</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Pairs</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                            <th scope="col" className="py-2 font-normal">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {comparisons.map((c) => (
                            <tr key={c.group} className="border-b border-line text-[13.5px]">
                                <td className="py-2 pr-4">{c.group}</td>
                                <td className="py-2 pr-4 text-ink-2">{c.members.length}</td>
                                <td className="py-2 pr-4 text-ink-2">{c.pairs.length}</td>
                                <td className="py-2 pr-4 text-ink-2">{statusLabel[c.status]}</td>
                                <td className="py-2">
                                    <button type="button" onClick={() => setCompDraft({ ...c })} className="ui text-[12.5px] underline">
                                        Edit
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {compDraft ? (
                    <div className="mt-6 max-w-[760px] border border-line p-4">
                        <div className="grid gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Group id (kebab-case)" value={compDraft.group} onChange={(v) => setCompDraft({ ...compDraft, group: v })} />
                                <label className="block">
                                    <span className="ui text-[12px] text-ink-2">Status</span>
                                    <select
                                        value={compDraft.status}
                                        onChange={(e) => setCompDraft({ ...compDraft, status: e.target.value as Status })}
                                        className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                    >
                                        <option value="pending">draft, kept off the site</option>
                                        <option value="published">published</option>
                                        <option value="retired">retired</option>
                                    </select>
                                </label>
                            </div>
                            <Area label="Verdict" value={compDraft.verdict} onChange={(v) => setCompDraft({ ...compDraft, verdict: v })} />

                            {compDraft.pairs.map((pair, i) => (
                                <div key={i} className="border border-line p-3">
                                    <div className="flex items-baseline justify-between">
                                        <span className="ui text-[11.5px] text-ink-3">Head to head {i + 1}</span>
                                        <button
                                            type="button"
                                            onClick={() => setCompDraft({ ...compDraft, pairs: compDraft.pairs.filter((_, j) => j !== i) })}
                                            className="ui text-[11.5px] text-danger underline"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                    <div className="mt-2 grid gap-2">
                                        <div className="grid grid-cols-2 gap-2">
                                            <label className="block">
                                                <span className="ui text-[12px] text-ink-2">Use this</span>
                                                <select
                                                    value={pair.a}
                                                    onChange={(e) =>
                                                        setCompDraft({
                                                            ...compDraft,
                                                            pairs: compDraft.pairs.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)),
                                                        })
                                                    }
                                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                                >
                                                    <option value="">pick an entry</option>
                                                    {rows.map((r) => (
                                                        <option key={r.id} value={r.id}>
                                                            {r.id}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <label className="block">
                                                <span className="ui text-[12px] text-ink-2">or this</span>
                                                <select
                                                    value={pair.b}
                                                    onChange={(e) =>
                                                        setCompDraft({
                                                            ...compDraft,
                                                            pairs: compDraft.pairs.map((x, j) => (j === i ? { ...x, b: e.target.value } : x)),
                                                        })
                                                    }
                                                    className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                                >
                                                    <option value="">pick an entry</option>
                                                    {rows.map((r) => (
                                                        <option key={r.id} value={r.id}>
                                                            {r.id}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        </div>
                                        <Area
                                            label="Use the first when"
                                            value={pair.use_a_when}
                                            onChange={(v) =>
                                                setCompDraft({ ...compDraft, pairs: compDraft.pairs.map((x, j) => (j === i ? { ...x, use_a_when: v } : x)) })
                                            }
                                        />
                                        <Area
                                            label="Use the second when"
                                            value={pair.use_b_when}
                                            onChange={(v) =>
                                                setCompDraft({ ...compDraft, pairs: compDraft.pairs.map((x, j) => (j === i ? { ...x, use_b_when: v } : x)) })
                                            }
                                        />
                                    </div>
                                </div>
                            ))}

                            <button
                                type="button"
                                onClick={() => setCompDraft({ ...compDraft, pairs: [...compDraft.pairs, { a: '', b: '', use_a_when: '', use_b_when: '' }] })}
                                className="ui w-fit border border-line px-3 py-1.5 text-[12.5px] hover:bg-surface-2"
                            >
                                Add a head-to-head
                            </button>
                        </div>
                        <div className="mt-4 flex gap-3">
                            <button type="button" onClick={() => void saveComparison()} className="ui border border-ink px-4 py-2 text-[13px] hover:bg-surface-2">
                                Save group
                            </button>
                            <button type="button" onClick={() => setCompDraft(null)} className="ui border border-line px-4 py-2 text-[13px]">
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : null}
            </section>

            <section className="mt-12">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <h2 className="text-[22px]">Gallery</h2>
                    <button
                        type="button"
                        onClick={() => setBuildDraft({ ...blankBuild })}
                        className="ui border border-ink px-3 py-1.5 text-[13px] hover:bg-surface-2"
                    >
                        Add a build
                    </button>
                </div>
                <p className="ui mt-1 text-[12px] text-ink-3">
                    A build reaches /gallery/ only when its status is published and the builder gave permission. Hiding it sets
                    the status to retired, which takes it off the site on the next build.
                </p>

                <table className="mt-4 w-full border-collapse text-left">
                    <thead>
                        <tr className="ui border-b border-ink text-[12px] text-ink-2">
                            <th scope="col" className="py-2 pr-4 font-normal">Build</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Skill</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Builder</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Kind</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Permission</th>
                            <th scope="col" className="py-2 pr-4 font-normal">Status</th>
                            <th scope="col" className="py-2 font-normal">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {builds.length === 0 ? (
                            <tr>
                                <td colSpan={7} className="py-3 text-[13px] text-ink-2">
                                    Nothing in the gallery table yet.
                                </td>
                            </tr>
                        ) : null}
                        {builds.map((b) => (
                            <tr key={b.id} className="border-b border-line text-[13.5px]">
                                <td className="py-2 pr-4">{b.title}</td>
                                <td className="py-2 pr-4 text-ink-2">{b.skill_id}</td>
                                <td className="py-2 pr-4 text-ink-2">{b.builder}</td>
                                <td className="py-2 pr-4 text-ink-2">{b.kind === 'author-demo' ? "author's demo" : 'independent'}</td>
                                <td className="py-2 pr-4 text-ink-2">{b.permission}</td>
                                <td className="py-2 pr-4 text-ink-2">{statusLabel[b.status]}</td>
                                <td className="py-2">
                                    <span className="flex flex-wrap gap-3">
                                        <button type="button" onClick={() => setBuildDraft({ ...b })} className="ui text-[12.5px] underline">
                                            Edit
                                        </button>
                                        {b.status !== 'published' ? (
                                            <button type="button" onClick={() => void setBuildStatus(b, 'published')} className="ui text-[12.5px] underline">
                                                Publish
                                            </button>
                                        ) : (
                                            <button type="button" onClick={() => void setBuildStatus(b, 'retired')} className="ui text-[12.5px] underline">
                                                Hide
                                            </button>
                                        )}
                                        <button type="button" onClick={() => void removeBuild(b)} className="ui text-[12.5px] text-danger underline">
                                            Remove
                                        </button>
                                    </span>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {buildDraft ? (
                    <div className="mt-6 max-w-[760px] border border-line p-4">
                        <div className="grid gap-3">
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Title" value={buildDraft.title} onChange={(v) => setBuildDraft({ ...buildDraft, title: v })} />
                                <Field label="Builder" value={buildDraft.builder} onChange={(v) => setBuildDraft({ ...buildDraft, builder: v })} hint="the name that appears on the gallery card" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="block">
                                    <span className="ui text-[12px] text-ink-2">Skill used</span>
                                    <select
                                        value={buildDraft.skill_id}
                                        onChange={(e) => setBuildDraft({ ...buildDraft, skill_id: e.target.value })}
                                        className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                    >
                                        <option value="">pick an entry</option>
                                        {rows.map((r) => (
                                            <option key={r.id} value={r.id}>
                                                {r.id}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block">
                                    <span className="ui text-[12px] text-ink-2">Kind</span>
                                    <select
                                        value={buildDraft.kind}
                                        onChange={(e) => setBuildDraft({ ...buildDraft, kind: e.target.value as Build['kind'] })}
                                        className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                    >
                                        <option value="author-demo">the skill author&apos;s own demo</option>
                                        <option value="independent">someone else&apos;s build</option>
                                    </select>
                                </label>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <Field label="Link to the build" value={buildDraft.url ?? ''} onChange={(v) => setBuildDraft({ ...buildDraft, url: v })} />
                                <Field
                                    label="Screenshot URL"
                                    value={buildDraft.screenshot ?? ''}
                                    onChange={(v) => setBuildDraft({ ...buildDraft, screenshot: v })}
                                    hint="paste a URL, or upload a file below"
                                />
                            </div>
                            <label className="block">
                                <span className="ui text-[12px] text-ink-2">Upload a screenshot</span>
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    onChange={(e) => void uploadShot(e.target.files?.[0])}
                                    className="ui mt-1 block w-full text-[12px] text-ink-2"
                                />
                                <span className="ui mt-1 block text-[11px] text-ink-3">
                                    Goes to the public gallery bucket and fills the URL field above. Leave both blank and the card shows no
                                    screenshot.
                                </span>
                            </label>
                            <Area label="Note" value={buildDraft.note ?? ''} onChange={(v) => setBuildDraft({ ...buildDraft, note: v })} hint="one line about what it does" />
                            <div className="grid grid-cols-2 gap-3">
                                <label className="block">
                                    <span className="ui text-[12px] text-ink-2">Permission</span>
                                    <select
                                        value={buildDraft.permission}
                                        onChange={(e) => setBuildDraft({ ...buildDraft, permission: e.target.value as Build['permission'] })}
                                        className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                    >
                                        <option value="pending">pending, not asked yet</option>
                                        <option value="granted">granted</option>
                                        <option value="denied">denied</option>
                                    </select>
                                </label>
                                <label className="block">
                                    <span className="ui text-[12px] text-ink-2">Status</span>
                                    <select
                                        value={buildDraft.status}
                                        onChange={(e) => setBuildDraft({ ...buildDraft, status: e.target.value as Status })}
                                        className="mt-1 w-full border border-line bg-transparent px-3 py-2 text-[14px]"
                                    >
                                        <option value="pending">draft, kept off the site</option>
                                        <option value="published">published</option>
                                        <option value="retired">retired, hidden</option>
                                    </select>
                                </label>
                            </div>
                        </div>
                        <div className="mt-4 flex gap-3">
                            <button type="button" onClick={() => void saveBuild()} className="ui border border-ink px-4 py-2 text-[13px] hover:bg-surface-2">
                                Save build
                            </button>
                            <button type="button" onClick={() => setBuildDraft(null)} className="ui border border-line px-4 py-2 text-[13px]">
                                Cancel
                            </button>
                        </div>
                    </div>
                ) : null}
            </section>
        </div>
    );
}
