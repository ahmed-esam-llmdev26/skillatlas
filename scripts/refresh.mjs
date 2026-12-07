#!/usr/bin/env node
// Weekly refresh of the measured signals on every published entry.
//
// Re-reads three things and nothing else: the install count from the entry's skills.sh page, and the
// repository stars and licence from the GitHub API. It writes them back with a new read date.
// It never touches status, the written fields (one_liner, what_it_is, use_when), opinions, links,
// category or the other popularity figures an editor or another source supplied.
// A figure that cannot be re-read this run keeps its old value and its old date, so a failed read
// never turns into a zero or a fresh-looking date.
//
// Uses the same authenticated route as the discovery job: SUPABASE_ADMIN_EMAIL and
// SUPABASE_ADMIN_PASSWORD from the runner's secrets. With --dry-run, or without them, it only prints
// the diff.
const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const adminEmail = process.env.SUPABASE_ADMIN_EMAIL;
const adminPassword = process.env.SUPABASE_ADMIN_PASSWORD;
const githubToken = process.env.GITHUB_TOKEN;
const dryRun = process.argv.includes('--dry-run') || !adminEmail || !adminPassword;
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? new Set(onlyArg.slice(7).split(',')) : null;

const today = () => new Date().toISOString().slice(0, 10);

function parseInstalls(raw) {
    const m = raw.replace(/,/g, '').trim().match(/^([\d.]+)\s*([kKmM])?$/);
    if (!m) return null;
    const n = Number(m[1]);
    if (Number.isNaN(n)) return null;
    const unit = m[2]?.toLowerCase();
    const scale = unit === 'm' ? 1e6 : unit === 'k' ? 1e3 : 1;
    // `half` is half the rounding step of the printed figure: "1.9M" means anything within 50,000.
    const decimals = (m[1].split('.')[1] ?? '').length;
    return { value: Math.round(n * scale), half: unit ? (scale / 10 ** decimals) / 2 : 0 };
}

async function signIn() {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password: adminPassword }),
    });
    if (!res.ok) throw new Error(`sign-in refused: ${res.status}`);
    return (await res.json()).access_token;
}

async function installsFrom(page) {
    const res = await fetch(page, { headers: { 'user-agent': 'skillatlas-refresh' } });
    if (!res.ok) throw new Error(`${page}: ${res.status}`);
    const html = await res.text();
    const block = html.match(/<span>\s*Installs\s*<\/span><\/div><div[^>]*>([\d.,]+\s*[kKmM]?)</);
    return block ? parseInstalls(block[1]) : null;
}

const gh = { 'user-agent': 'skillatlas-refresh', accept: 'application/vnd.github+json', ...(githubToken ? { authorization: `Bearer ${githubToken}` } : {}) };

async function repoFrom(repoUrl) {
    const path = new URL(repoUrl).pathname.replace(/^\//, '').replace(/\.git$/, '');
    const res = await fetch(`https://api.github.com/repos/${path}`, { headers: gh });
    if (!res.ok) throw new Error(`${path}: ${res.status}`);
    return res.json();
}

const token = dryRun ? null : await signIn();
const bearer = token ?? anonKey;
const list = await fetch(`${url}/rest/v1/skills?select=id,links,popularity,license&status=eq.published&order=id.asc`, {
    headers: { apikey: anonKey, authorization: `Bearer ${bearer}`, accept: 'application/json' },
});
if (!list.ok) throw new Error(`reading skills: ${list.status}`);
// Entries the owner asked to leave alone are never touched by the refresh.
const protectedIds = new Set(['design-mobile-apps', 'hyperframes-cli', 'media-use']);
const rows = (await list.json()).filter((r) => !protectedIds.has(r.id) && (!only || only.has(r.id)));
console.log(`refresh: ${rows.length} published entries${dryRun ? ' (dry run, nothing is written)' : ''}`);

let changed = 0;
let failed = 0;
let unknown = 0;
for (const row of rows) {
    const pop = { ...(row.popularity ?? {}) };
    const lic = row.license ?? null;
    const notes = [];
    let installsRead = false;
    const next = { popularity: pop, license: lic };

    try {
        const page = row.links?.skill_page;
        if (page && /skills\.sh/.test(page)) {
            const read = await installsFrom(page);
            if (read === null) notes.push('installs: not readable, kept');
            else if (typeof pop.installs === 'number' && Math.abs(read.value - pop.installs) <= read.half) {
                // The page prints a rounded figure that agrees with the stored one: keep the exact value.
                notes.push('installs: page agrees within its rounding, kept');
            } else {
                notes.push(`installs ${pop.installs} -> ${read.value}`);
                pop.installs = read.value;
                pop.source = `${page} (installs), GitHub API (stars), read ${today()}`;
                installsRead = true;
            }
        } else notes.push('installs: no skills.sh page, kept');
    } catch (err) {
        notes.push(`installs: ${err.message}, kept`);
        failed += 1;
    }

    try {
        const repo = await repoFrom(row.links.repo);
        if (typeof repo.stargazers_count === 'number') {
            if (repo.stargazers_count !== pop.repo_stars) notes.push(`stars ${pop.repo_stars ?? 'none'} -> ${repo.stargazers_count}`);
            pop.repo_stars = repo.stargazers_count;
        }
        const fileScoped = Boolean(lic?.scope) && !/^repository /i.test(lic.scope);
        if (fileScoped) {
            // The licence was read from a file inside a subfolder; the repository-level answer says nothing about it.
            notes.push('licence: read from a file in a subfolder, repository answer does not apply, kept');
        }
        const spdx = fileScoped ? (lic.spdx ?? null) : repo.license ? (repo.license.spdx_id ?? null) : null;
        const old = lic?.spdx ?? null;
        if (spdx !== old) notes.push(`licence ${old ?? 'none'} -> ${spdx ?? 'none'}`);
        if (!fileScoped) next.license = {
            ...(lic ?? {}),
            spdx,
            scope: lic?.scope ?? `repository ${repo.full_name}`,
            source: lic?.source ?? `https://api.github.com/repos/${repo.full_name}/license`,
            checked_on: today(),
            ...(lic?.note
                ? { note: spdx ? `${spdx} as GitHub reads the repository licence file; read ${today()}.` : `No licence file in the repository, which means all rights reserved; read ${today()}.` }
                : {}),
        };
        pop.checked_on = today();
        if (!installsRead && typeof pop.repo_stars === 'number') pop.source = `${pop.source ?? ''}`;
    } catch (err) {
        notes.push(`stars and licence: unknown this run (${err.message}), stored values and their dates kept`);
        unknown += 1;
    }

    // The read date moves only when the install count or the repository was actually re-read.
    if (installsRead) pop.checked_on = today();
    const moved = JSON.stringify(next) !== JSON.stringify({ popularity: row.popularity, license: row.license });
    console.log(`  ${row.id}: ${notes.filter((n) => !n.includes('kept')).join('; ') || 'no change in figures'}${notes.some((n) => n.includes('kept')) ? ` [${notes.filter((n) => n.includes('kept')).join('; ')}]` : ''}`);
    if (!moved || dryRun) continue;

    // Write only the keys this run actually changed, merged into the row as it is right now. A field
    // the run did not measure (installs_weekly, weekly_change_pct, anything an editor set since the
    // list was read) is carried over from the fresh row and never replaced by an older copy.
    const changedKeys = (a, b) => Object.keys(b ?? {}).filter((k) => JSON.stringify(a?.[k]) !== JSON.stringify(b[k]));
    const popDelta = Object.fromEntries(changedKeys(row.popularity, next.popularity).map((k) => [k, next.popularity[k]]));
    const licDelta = Object.fromEntries(changedKeys(row.license, next.license).map((k) => [k, next.license[k]]));
    const headersAuth = { apikey: anonKey, authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=minimal' };
    const freshRes = await fetch(`${url}/rest/v1/skills?select=popularity,license&id=eq.${encodeURIComponent(row.id)}`, { headers: headersAuth });
    const fresh = freshRes.ok ? (await freshRes.json())[0] : null;
    if (!fresh) {
        console.warn(`    could not re-read ${row.id} before writing, left alone`);
        failed += 1;
        continue;
    }
    const patch = {};
    if (Object.keys(popDelta).length) patch.popularity = { ...(fresh.popularity ?? {}), ...popDelta };
    if (Object.keys(licDelta).length) patch.license = { ...(fresh.license ?? {}), ...licDelta };
    if (!Object.keys(patch).length) continue;
    const res = await fetch(`${url}/rest/v1/skills?id=eq.${encodeURIComponent(row.id)}`, {
        method: 'PATCH',
        headers: headersAuth,
        body: JSON.stringify(patch),
    });
    if (!res.ok) {
        console.warn(`    write failed: ${res.status} ${(await res.text()).slice(0, 160)}`);
        failed += 1;
        continue;
    }
    changed += 1;
}
console.log(`refresh: wrote ${changed} rows, ${failed} failed, ${unknown} with stars/licence unknown this run; status and written text untouched`);
