// Builds the search index the catalogue page reads. It carries only what the search box
// matches and the result row prints, so the page payload stays small as the catalogue grows.
import { mkdirSync, writeFileSync } from 'node:fs';
import skillsJson from '../content/skills.json';
import categoriesJson from '../content/categories.json';
import { categorySchema, skillSchema } from '../src/lib/schema';
import { importanceScore, weeklyChange } from '../src/lib/rank';

const skills = skillsJson.map((s) => skillSchema.parse(s));
const categories = categoriesJson.map((c) => categorySchema.parse(c));
const label = new Map(categories.map((c) => [c.id, c.label]));

const records = skills
    .map((s) => ({
        id: s.id,
        name: s.name,
        author: s.author,
        category: s.category,
        category_label: label.get(s.category) ?? s.category,
        licence: s.license?.spdx ?? null,
        installs: s.popularity.installs,
        installs_weekly: s.popularity.installs_weekly ?? null,
        weekly_change: weeklyChange(s),
        score: importanceScore(s),
        one_liner: s.one_liner,
    }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

const out = { count: records.length, skills: records };
mkdirSync('public', { recursive: true });
writeFileSync('public/search-index.json', `${JSON.stringify(out)}\n`);
console.log(`search index: ${records.length} skills, ${(JSON.stringify(out).length / 1024).toFixed(1)} kB`);
