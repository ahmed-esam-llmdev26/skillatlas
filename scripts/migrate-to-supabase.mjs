#!/usr/bin/env node
// One-off: push the local JSON catalogue into Supabase. Idempotent on id.
import { readFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;
if (!url || !key) {
    console.error('set SUPABASE_URL and SUPABASE_SERVICE_KEY');
    process.exit(1);
}

const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' };
const read = async (f) => JSON.parse(await readFile(f, 'utf8'));

const categories = (await read('content/categories.json')).map((c, i) => ({ ...c, sort_order: i }));
const skills = (await read('content/skills.json')).map((s) => ({
    ...s,
    status: 'published',
    source_key: `${new URL(s.links.repo).pathname.replace(/^\//, '').split('/').slice(0, 2).join('/')}#${s.id}`,
    provenance: { imported_from: 'batch-01 v2', imported_at: new Date().toISOString() },
}));
const comparisons = (await read('content/comparisons.json')).map((c) => ({ ...c, status: 'published' }));

async function upsert(table, rows) {
    const res = await fetch(`${url}/rest/v1/${table}`, { method: 'POST', headers, body: JSON.stringify(rows) });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    console.log(`${table}: ${rows.length} rows`);
}

await upsert('categories', categories);
await upsert('skills', skills);
await upsert('comparisons', comparisons);
