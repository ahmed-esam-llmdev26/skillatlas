import React from 'react';
import { ImageResponse } from 'next/og';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { categories, comparisons, meta, skills } from '../src/lib/data';

const OUT = path.join(process.cwd(), 'public', 'og');
const INK = '#14181a';
const INK_2 = '#4c545a';
const INK_3 = '#767e80';
const PAPER = '#eff1ea';
const LINE = '#c7ccbe';
const ACCENT = '#1e34c8';

function cut(text: string, max: number): string {
    const flat = text.replace(/\s+/g, ' ').trim();
    return flat.length <= max ? flat : `${flat.slice(0, max - 1).trimEnd()}…`;
}

function capitalize(text: string): string {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

type Card = { kicker: string; title: string; subtitle: string; body: string; footer: string };

function Card({ kicker, title, subtitle, body, footer }: Card) {
    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                height: '100%',
                background: PAPER,
                padding: '60px 72px 56px',
                color: INK,
                fontFamily: 'sans-serif',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 22, letterSpacing: 6, color: INK_3 }}>SKILLATLAS</span>
                <span style={{ fontSize: 22, color: ACCENT }}>{kicker}</span>
            </div>
            <div style={{ display: 'flex', height: 2, background: INK, marginTop: 20, marginBottom: 34 }} />
            <div style={{ display: 'flex', fontSize: title.length > 26 ? 60 : 74, lineHeight: 1.05, letterSpacing: -1 }}>{title}</div>
            <div style={{ display: 'flex', fontSize: 26, color: INK_2, marginTop: 18 }}>{subtitle}</div>
            <div style={{ display: 'flex', flexGrow: 1, alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', fontSize: 29, lineHeight: 1.4, color: INK, paddingBottom: 26 }}>{body}</div>
            </div>
            <div style={{ display: 'flex', height: 1, background: LINE, marginBottom: 18 }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 21, color: INK_3 }}>
                <span>{footer}</span>
                <span>ahmed-esam-llmdev26.github.io/skillatlas</span>
            </div>
        </div>
    );
}

async function render(card: Card, file: string) {
    const res = new ImageResponse(<Card {...card} />, { width: 1200, height: 630 });
    const buf = Buffer.from(await res.arrayBuffer());
    writeFileSync(path.join(OUT, file), buf);
    return `${file} ${buf.length}b`;
}

async function main() {
    mkdirSync(OUT, { recursive: true });
    const written: string[] = [];
    const compiled = meta.meta.compiled_on;
    const totalInstalls = skills.reduce((sum, s) => sum + s.popularity.installs, 0);

    written.push(
        await render(
            {
                kicker: 'catalogue',
                title: 'Agent skills, curated',
                subtitle: `${skills.length} skills · ${categories.length} categories · ${comparisons.length} comparison groups`,
                body: 'What each skill does, how to install it, several popularity signals, and when to pick it over the skill it overlaps with. Every number carries its source and read date.',
                footer: `checked ${compiled} · ${totalInstalls.toLocaleString('en-US')} installs tracked`,
            },
            'site.png',
        ),
    );

    for (const c of comparisons) {
        const names = c.members.map((m) => skills.find((s) => s.id === m)?.name ?? m);
        written.push(
            await render(
                {
                    kicker: 'comparison',
                    title: capitalize(c.group.replace(/-/g, ' ')),
                    subtitle: `${c.members.length} skills · ${c.pairs.length} head-to-head ${c.pairs.length === 1 ? 'pair' : 'pairs'}`,
                    body: cut(c.verdict, 190),
                    footer: `checked ${compiled} · ${names.length} skills compared`,
                },
                `compare-${c.group}.png`,
            ),
        );
    }

    // Per-entry card, only where the entry has no captured image of its own.
    for (const s of skills) {
        const shot = s.media?.screenshot;
        if (shot && existsSync(path.join(process.cwd(), 'public', shot.replace(/^\//, '')))) continue;
        const cat = categories.find((c) => c.id === s.category);
        written.push(
            await render(
                {
                    kicker: 'agent skill',
                    title: s.name,
                    subtitle: `${s.author} · ${cat?.label ?? s.category} · ${s.popularity.installs.toLocaleString('en-US')} installs`,
                    body: cut(s.one_liner, 190),
                    footer: s.install,
                },
                `skill-${s.id}.png`,
            ),
        );
    }

    console.log(`og images: ${written.length}\n${written.join('\n')}`);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
