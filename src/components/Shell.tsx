'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { skills, comparisons, categories } from '@/lib/data';

const nav = [
    { href: '/', label: 'Catalogue' },
    { href: '/skills/', label: 'All skills' },
    { href: '/compare/', label: 'Compare' },
    { href: '/trends/', label: 'Trends' },
    { href: '/gallery/', label: 'Gallery' },
    { href: '/sources/', label: 'Sources' },
    { href: '/methodology/', label: 'Method' },
];

export function Shell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname() ?? '/';
    const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

    return (
        <div className="min-h-screen">
            <header className="border-b border-line">
                <div className="mx-auto w-full max-w-[1120px] px-5 md:px-8">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 pt-7 pb-4">
                        <Link href="/" className="ui text-[30px] leading-none tracking-[-0.04em] md:text-[34px]">
                            SkillAtlas
                        </Link>
                        <p className="ui text-[12.5px] leading-5 text-ink-2">
                            {skills.length} entries · {categories.length} categories · {comparisons.length} comparison groups
                        </p>
                    </div>
                    <nav aria-label="Sections" className="flex flex-wrap gap-x-7 gap-y-1 border-t border-line py-2.5">
                        {nav.map(({ href, label }) => (
                            <Link
                                key={href}
                                href={href}
                                aria-current={isActive(href) ? 'page' : undefined}
                                className={`ui text-[13px] leading-6 transition-colors hover:text-accent ${
                                    isActive(href) ? 'text-ink underline decoration-accent decoration-2 underline-offset-[6px]' : 'text-ink-2'
                                }`}
                            >
                                {label}
                            </Link>
                        ))}
                    </nav>
                </div>
            </header>
            <main className="mx-auto w-full max-w-[1120px] px-5 py-10 md:px-8 md:py-14">{children}</main>
            <footer className="border-t border-line">
                <div className="mx-auto flex w-full max-w-[1120px] flex-wrap justify-between gap-3 px-5 py-6 ui text-[12px] text-ink-3 md:px-8">
                    <p>SkillAtlas · sources and read dates on every entry</p>
                    <p>Built with the skills it catalogues</p>
                </div>
            </footer>
        </div>
    );
}
