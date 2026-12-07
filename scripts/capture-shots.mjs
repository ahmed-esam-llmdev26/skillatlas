#!/usr/bin/env node
// Screenshots for the candidates the discovery job queued in this run, and only those.
//
//   node scripts/capture-shots.mjs capture   photographs each queued skill's own skills.sh page into
//                                            public/shots/<id>.png (the workflow commits the files)
//   node scripts/capture-shots.mjs record    writes the media record (path, alt text, credit line) on
//                                            each row whose file is in the repository
//
// The alt text describes what the picture shows and the credit line names the page and the capture
// date. Neither says anything about the skill's quality. Same authenticated route as the other jobs.
import { readFile, access } from 'node:fs/promises';

const mode = process.argv[2];
const queued = JSON.parse(await readFile(new URL('../queued.json', import.meta.url), 'utf8').catch(() => '[]'));
const today = () => new Date().toISOString().slice(0, 10);
const shotPath = (id) => new URL(`../public/shots/${id}.png`, import.meta.url);

if (!queued.length) {
    console.log('capture: nothing was queued in this run');
    process.exit(0);
}

if (mode === 'capture') {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1920, height: 993 } });
    for (const q of queued) {
        try {
            await page.goto(q.url, { waitUntil: 'networkidle', timeout: 45000 });
            await page.screenshot({ path: shotPath(q.id).pathname });
            console.log(`  captured ${q.id} from ${q.url}`);
        } catch (err) {
            console.warn(`  no capture for ${q.id}: ${err.message.split('\n')[0]}`);
        }
    }
    await browser.close();
} else if (mode === 'record') {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    const auth = await fetch(`${url}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: anonKey, 'content-type': 'application/json' },
        body: JSON.stringify({ email: process.env.SUPABASE_ADMIN_EMAIL, password: process.env.SUPABASE_ADMIN_PASSWORD }),
    });
    if (!auth.ok) throw new Error(`sign-in refused: ${auth.status}`);
    const token = (await auth.json()).access_token;
    for (const q of queued) {
        const has = await access(shotPath(q.id)).then(() => true, () => false);
        if (!has) {
            console.log(`  ${q.id}: no file, media left empty`);
            continue;
        }
        const media = {
            screenshot: `/shots/${q.id}.png`,
            alt: `skills.sh page for the ${q.name} skill with install command and summary`,
            credit: `Screenshot of ${q.url}, captured ${today()}`,
        };
        const res = await fetch(`${url}/rest/v1/skills?id=eq.${encodeURIComponent(q.id)}&status=eq.pending`, {
            method: 'PATCH',
            headers: { apikey: anonKey, authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=minimal' },
            body: JSON.stringify({ media }),
        });
        console.log(`  ${q.id}: media ${res.ok ? 'recorded' : `failed ${res.status}`}`);
    }
} else {
    console.error('usage: capture-shots.mjs capture|record');
    process.exit(1);
}
