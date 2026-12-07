import type { Metadata } from 'next';

/** Canonical origin + basePath for the deployed site. One place, used by metadata, sitemap and robots. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://ahmed-esam-llmdev26.github.io/skillatlas').replace(/\/+$/, '');
export const SITE_NAME = 'SkillAtlas';
export const SITE_DESCRIPTION =
    'A curated catalogue of installable agent skills: what each one does, how to install it, several popularity signals, and when to pick it over the skill it overlaps with. Every number carries its source and read date.';

export const OG_CARD_SIZE = { width: 1200, height: 630 };

export function absoluteUrl(path: string): string {
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `${SITE_URL}${clean}`;
}

export function clampText(text: string, max = 200): string {
    const flat = text.replace(/\s+/g, ' ').trim();
    if (flat.length <= max) return flat;
    const cut = flat.slice(0, max - 1);
    const atWord = cut.lastIndexOf(' ');
    const head = (atWord > max * 0.6 ? cut.slice(0, atWord) : cut).replace(/[\s,;:.-]+$/, '');
    return `${head}…`;
}

type PageMetaInput = {
    title: string;
    description: string;
    /** Site-absolute path, trailing slash, e.g. "/skills/agent-browser/". */
    path: string;
    image?: { url: string; width: number; height: number; alt: string };
    type?: 'website' | 'article';
};

/** Title, description, canonical, Open Graph and Twitter card for one page. */
export function pageMetadata({ title, description, path, image, type = 'website' }: PageMetaInput): Metadata {
    const url = absoluteUrl(path);
    const img = image ?? {
        url: absoluteUrl('/og/site.png'),
        ...OG_CARD_SIZE,
        alt: `${SITE_NAME} — agent skills catalogue`,
    };
    const desc = clampText(description, 200);
    return {
        title,
        description: desc,
        alternates: { canonical: url },
        openGraph: {
            type,
            url,
            siteName: SITE_NAME,
            title,
            description: desc,
            images: [img],
            locale: 'en',
        },
        twitter: {
            card: 'summary_large_image',
            title,
            description: desc,
            images: [img.url],
        },
    };
}
