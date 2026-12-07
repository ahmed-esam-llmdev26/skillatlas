import type { Metadata } from 'next';
import { Archivo, JetBrains_Mono, Newsreader } from 'next/font/google';
import './globals.css';
import { Shell } from '@/components/Shell';
import { OG_CARD_SIZE, SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from '@/lib/seo';

const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap', axes: ['wdth'] });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono-jb', display: 'swap' });

const siteImage = {
    url: absoluteUrl('/og/site.png'),
    ...OG_CARD_SIZE,
    alt: 'SkillAtlas — agent skills catalogue',
};

export const metadata: Metadata = {
    metadataBase: new URL(`${SITE_URL}/`),
    title: 'SkillAtlas — agent skills, curated',
    description: SITE_DESCRIPTION,
    applicationName: SITE_NAME,
    alternates: { canonical: absoluteUrl('/') },
    robots: { index: true, follow: true },
    openGraph: {
        type: 'website',
        siteName: SITE_NAME,
        url: absoluteUrl('/'),
        title: 'SkillAtlas — agent skills, curated',
        description: SITE_DESCRIPTION,
        images: [siteImage],
        locale: 'en',
    },
    twitter: {
        card: 'summary_large_image',
        title: 'SkillAtlas — agent skills, curated',
        description: SITE_DESCRIPTION,
        images: [siteImage.url],
    },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className={`${archivo.variable} ${newsreader.variable} ${mono.variable}`}>
            <body>
                <Shell>{children}</Shell>
            </body>
        </html>
    );
}
