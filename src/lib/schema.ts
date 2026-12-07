import { z } from 'zod';

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD');

export const popularitySchema = z.object({
    installs: z.number().int().nonnegative(),
    installs_weekly: z.number().int().nonnegative().optional(),
    installs_last_week: z.number().int().nonnegative().optional(),
    weekly_change_pct: z.number().optional(),
    repo_stars: z.number().int().nonnegative().optional(),
    source: z.string().min(1),
    checked_on: dateString,
});

export const opinionSchema = z.object({
    quote: z.string().min(1),
    author: z.string().min(1),
    platform: z.string().min(1),
    url: z.string().url(),
    score_at_read: z.number().nullable().optional(),
    stance: z.enum(['positive', 'negative', 'mixed', 'caution']),
    scope_note: z.string().min(1).optional(),
});

/** spdx null means no licence file was found, which is not the same as "unlicensed by accident": state it. */
export const licenseSchema = z.object({
    spdx: z.string().min(1).nullable(),
    scope: z.string().min(1),
    source: z.string().min(1),
    checked_on: dateString,
    note: z.string().min(1).optional(),
});

export const mediaSchema = z.object({
    screenshot: z.string().min(1),
    alt: z.string().min(1),
    credit: z.string().optional(),
});

export const skillSchema = z.object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'id must be lowercase kebab-case'),
    name: z.string().min(1),
    author: z.string().min(1),
    category: z.string().min(1),
    one_liner: z.string().min(1),
    what_it_is: z.string().min(1),
    use_when: z.string().min(1),
    install: z.string().min(1).refine((v) => v.startsWith('npx skills add '), 'install must be an npx skills add command'),
    links: z.object({
        repo: z.string().url(),
        skill_page: z.string().url().optional(),
        docs: z.string().url().optional(),
        registry: z.string().url().optional(),
    }),
    popularity: popularitySchema,
    quality: z.record(z.union([z.string(), z.number()])).nullish(),
    trend: z.object({
        direction: z.enum(['up', 'steady', 'flat', 'down']),
        note: z.string().optional(),
    }),
    license: licenseSchema.nullish(),
    opinions: z.array(opinionSchema).nullish().transform((v) => v ?? []),
    media: mediaSchema.nullish(),
});

export const pairSchema = z.object({
    a: z.string().min(1),
    b: z.string().min(1),
    use_a_when: z.string().min(1),
    use_b_when: z.string().min(1),
});

export const comparisonSchema = z.object({
    group: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    members: z.array(z.string().min(1)).min(2),
    pairs: z.array(pairSchema).min(1),
    verdict: z.string().min(1),
});

export const categorySchema = z.object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    label: z.string().min(1),
    description: z.string().min(1),
});

export type Skill = z.infer<typeof skillSchema>;
export type Comparison = z.infer<typeof comparisonSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Opinion = z.infer<typeof opinionSchema>;
export type License = z.infer<typeof licenseSchema>;
