#!/usr/bin/env node
// Build the public gallery feed from Supabase: things people built with a catalogued
// skill. Only rows a moderator published come back (the anon role can read nothing
// else), and a build only renders when its builder gave permission.
// Writes content/gallery.json for the page and public/api/gallery.json for the API.
import { mkdirSync, writeFileSync } from 'node:fs';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_ANON_KEY;
const out = { generated_at: new Date().toISOString(), source: 'supabase: public.builds', builds: [] };

if (!url || !key) {
    console.log('SUPABASE_URL / SUPABASE_ANON_KEY not set - gallery stays empty');
} else {
    const res = await fetch(`${url}/rest/v1/builds?select=*&status=eq.published&order=created_at.desc`, {
        headers: { apikey: key, authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`builds: ${res.status} ${await res.text()}`);
    const rows = await res.json();
    out.builds = rows
        .filter((row) => row.permission === 'granted')
        .map((row) => ({
            id: row.id,
            skill_id: row.skill_id,
            title: row.title,
            builder: row.builder,
            url: row.url ?? null,
            screenshot: row.screenshot ?? null,
            kind: row.kind,
            note: row.note ?? null,
            created_at: row.created_at,
        }));
    console.log(`gallery: ${out.builds.length} published build(s)`);
}

writeFileSync('content/gallery.json', JSON.stringify(out, null, 2) + '\n');
mkdirSync('public/api', { recursive: true });
writeFileSync('public/api/gallery.json', JSON.stringify(out, null, 2) + '\n');
