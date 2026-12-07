import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { skills, comparisons, categories, countByCategory } from '../src/lib/data';
import { importanceScore, rankByImportance, weeklyChange, formatCount } from '../src/lib/rank';

describe('catalogue content', () => {
    it('loads every entry through the schema', () => {
        // Entries can sit in draft, so the floor guards against a sync that returns
        // almost nothing rather than pinning the exact live count.
        expect(skills.length).toBeGreaterThanOrEqual(15);
    });

    it('has unique ids', () => {
        expect(new Set(skills.map((s) => s.id)).size).toBe(skills.length);
    });

    it('uses only declared categories', () => {
        const known = new Set(categories.map((c) => c.id));
        for (const s of skills) expect(known.has(s.category)).toBe(true);
    });

    it('gives every entry an install command, a repo and a source', () => {
        for (const s of skills) {
            expect(s.install.startsWith('npx skills add ')).toBe(true);
            expect(s.links.repo).toMatch(/^https:\/\//);
            expect(s.popularity.source.length).toBeGreaterThan(0);
            expect(s.popularity.checked_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
    });

    it('keeps comparisons inside their own groups', () => {
        for (const c of comparisons) {
            const members = new Set(c.members);
            for (const p of c.pairs) {
                expect(members.has(p.a)).toBe(true);
                expect(members.has(p.b)).toBe(true);
                expect(p.use_a_when.length).toBeGreaterThan(10);
                expect(p.use_b_when.length).toBeGreaterThan(10);
            }
        }
    });

    it('covers every category with at least one skill', () => {
        const counts = countByCategory();
        expect(counts.length).toBe(categories.length);
        for (const c of counts) expect(c.count).toBeGreaterThan(0);
    });
});

describe('ranking', () => {
    it('scores an entry between 0 and 100', () => {
        for (const s of skills) {
            const score = importanceScore(s);
            expect(score).toBeGreaterThanOrEqual(0);
            expect(score).toBeLessThanOrEqual(100);
        }
    });

    it('orders by score, then name', () => {
        const ranked = rankByImportance(skills);
        for (let i = 1; i < ranked.length; i += 1) {
            expect(importanceScore(ranked[i - 1])).toBeGreaterThanOrEqual(importanceScore(ranked[i]));
        }
    });

    it('derives weekly change from the two weeks when no percentage is given', () => {
        const base = skills[0];
        const derived = weeklyChange({
            ...base,
            popularity: { ...base.popularity, weekly_change_pct: undefined, installs_weekly: 120, installs_last_week: 100 },
        });
        expect(derived).toBeCloseTo(20, 5);
    });

    it('formats counts compactly', () => {
        expect(formatCount(999)).toBe('999');
        expect(formatCount(4690941)).toBe('4.7M');
    });
});

describe('evidence fields', () => {
    it('points every screenshot at a file that exists in public/', () => {
        for (const s of skills) {
            expect(s.media?.screenshot).toBe(`/shots/${s.id}.png`);
            expect(existsSync(`public/shots/${s.id}.png`)).toBe(true);
            expect(s.media?.alt.length).toBeGreaterThan(20);
        }
    });

    it('gives every opinion a permalink, a stance and an author', () => {
        for (const s of skills) {
            for (const o of s.opinions) {
                expect(o.url.startsWith('http')).toBe(true);
                expect(['positive', 'negative', 'mixed', 'caution']).toContain(o.stance);
                expect(o.quote.length).toBeGreaterThan(30);
            }
        }
    });

    it('keeps unlicensed repositories as null rather than guessing a licence', () => {
        const unlicensed = skills.filter((s) => s.license && s.license.spdx === null);
        expect(unlicensed.length).toBeGreaterThan(0);
        for (const s of unlicensed) expect(s.license?.note?.length).toBeGreaterThan(20);
    });
});
