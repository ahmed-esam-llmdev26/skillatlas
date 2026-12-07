import { readFileSync } from 'node:fs';

export type Build = {
    id: string;
    skill_id: string;
    title: string;
    builder: string;
    url: string | null;
    screenshot: string | null;
    kind: 'author-demo' | 'independent' | string;
    note: string | null;
    created_at: string;
};

export type Gallery = { generated_at: string; source: string; builds: Build[] };

let cached: Gallery | null | undefined;

/** content/gallery.json is generated before the build; a missing file means "nothing yet". */
export function gallery(): Gallery {
    if (cached !== undefined && cached !== null) return cached;
    try {
        cached = JSON.parse(readFileSync('content/gallery.json', 'utf8')) as Gallery;
    } catch {
        cached = { generated_at: new Date(0).toISOString(), source: 'supabase: public.builds', builds: [] };
    }
    return cached as Gallery;
}
