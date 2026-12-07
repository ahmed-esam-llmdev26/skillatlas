import skillsJson from '../../content/skills.json';
import comparisonsJson from '../../content/comparisons.json';
import categoriesJson from '../../content/categories.json';
import metaJson from '../../content/meta.json';
import { categorySchema, comparisonSchema, skillSchema, type Category, type Comparison, type Skill } from './schema';

function load(): { skills: Skill[]; comparisons: Comparison[]; categories: Category[]; meta: typeof metaJson } {
    const skills = skillsJson.map((s) => skillSchema.parse(s));
    const comparisons = comparisonsJson.map((c) => comparisonSchema.parse(c));
    const categories = categoriesJson.map((c) => categorySchema.parse(c));

    const ids = new Set<string>();
    for (const s of skills) {
        if (ids.has(s.id)) throw new Error(`duplicate skill id: ${s.id}`);
        ids.add(s.id);
    }
    const known = new Set(categories.map((c) => c.id));
    for (const s of skills) {
        if (!known.has(s.category)) throw new Error(`${s.id}: unknown category ${s.category}`);
    }
    for (const c of comparisons) {
        for (const m of c.members) if (!ids.has(m)) throw new Error(`${c.group}: unknown member ${m}`);
        for (const p of c.pairs) {
            if (!c.members.includes(p.a) || !c.members.includes(p.b)) throw new Error(`${c.group}: pair outside members`);
        }
    }
    return { skills, comparisons, categories, meta: metaJson };
}

export const { skills, comparisons, categories, meta } = load();

export function skillById(id: string): Skill | undefined {
    return skills.find((s) => s.id === id);
}

export function categoryById(id: string): Category | undefined {
    return categories.find((c) => c.id === id);
}

export function comparisonForSkill(id: string): Comparison | undefined {
    return comparisons.find((c) => c.members.includes(id));
}

export function comparisonByGroup(group: string): Comparison | undefined {
    return comparisons.find((c) => c.group === group);
}

export function countByCategory(): { id: string; label: string; count: number }[] {
    return categories
        .map((c) => ({ id: c.id, label: c.label, count: skills.filter((s) => s.category === c.id).length }))
        .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
