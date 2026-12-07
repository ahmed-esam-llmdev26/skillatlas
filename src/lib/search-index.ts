/** One row of the generated catalogue index: what the search matches and the result row prints. */
export type SearchRecord = {
    id: string;
    name: string;
    author: string;
    category: string;
    category_label: string;
    licence: string | null;
    installs: number;
    installs_weekly: number | null;
    weekly_change: number | null;
    score: number;
    one_liner: string;
};

export type SearchIndex = { count: number; skills: SearchRecord[] };
