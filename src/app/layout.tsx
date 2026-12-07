import type { Metadata } from 'next';
import { Archivo, JetBrains_Mono, Newsreader } from 'next/font/google';
import './globals.css';
import { Shell } from '@/components/Shell';

const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap', axes: ['wdth'] });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono-jb', display: 'swap' });

export const metadata: Metadata = {
    title: 'SkillAtlas — agent skills catalogue',
    description: 'A curated catalogue of installable agent skills: what each one does, how to install it, how popular it is, and when to use it over the alternative.',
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
