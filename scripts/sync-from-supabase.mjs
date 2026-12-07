#!/usr/bin/env node
// Pull published entries from Supabase into content/*.json before the build.
// The database is the source of truth; the JSON is a build artefact, not a commit target.
import { writeFile } from 'node:fs/promises';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) {
    console.log('SUPABASE_URL / SUPABASE_ANON_KEY not set - keeping the JSON already in content/');
    process.exit(0);
}

async function select(table, query = 'select=*') {
    const res = await fetch(`${url}/rest/v1/${table}?${query}`, {
        headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    return res.json();
}

const [skills, comparisons, categories] = await Promise.all([
    select('skills', 'select=*&status=eq.published&order=name.asc'),
    select('comparisons', 'select=*&status=eq.published'),
    select('categories', 'select=*&order=sort_order.asc'),
]);

const clean = (row) => {
    const { status, source_key, provenance, first_seen, updated_at, ...rest } = row;
    return rest;
};

await writeFile('content/skills.json', `${JSON.stringify(skills.map(clean), null, 2)}\n`);
await writeFile('content/comparisons.json', `${JSON.stringify(comparisons.map(clean), null, 2)}\n`);
await writeFile('content/categories.json', `${JSON.stringify(categories.map(clean), null, 2)}\n`);
console.log(`synced ${skills.length} skills, ${comparisons.length} comparisons, ${categories.length} categories from Supabase`);
