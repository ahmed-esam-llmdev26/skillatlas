import Link from 'next/link';
import { Compass, List, Scale, TrendingUp, FileText, Boxes } from 'lucide-react';
import { skills, comparisons } from '@/lib/data';

const nav = [
    { href: '/', label: 'Catalogue', icon: Compass },
    { href: '/skills/', label: 'Skills', icon: List },
    { href: '/compare/', label: 'Compare', icon: Scale },
    { href: '/trends/', label: 'Trends', icon: TrendingUp },
    { href: '/sources/', label: 'Sources', icon: FileText },
];

export function Shell({ children }: { children: React.ReactNode }) {
    return (
        <div className="mx-auto flex min-h-screen w-full max-w-[1200px] flex-col md:flex-row">
            <aside className="md:sticky md:top-0 md:h-screen md:w-[240px] md:shrink-0 md:border-r md:border-line">
                <div className="flex items-center gap-2 px-5 py-5 md:flex-col md:items-start md:gap-6">
                    <Link href="/" className="flex items-center gap-2">
                        <Boxes size={20} className="text-accent" aria-hidden />
                        <span className="text-[17px] font-semibold tracking-tight">SkillAtlas</span>
                    </Link>
                    <p className="hidden text-[12px] leading-5 text-ink-2 md:block">
                        {skills.length} skills · {comparisons.length} comparisons
                    </p>
                </div>
                <nav aria-label="Main" className="grid grid-cols-5 border-t border-line px-1 py-1 md:flex md:flex-col md:gap-1 md:border-t-0 md:px-3 md:py-2">
                    {nav.map(({ href, label, icon: Icon }) => (
                        <Link
                            key={href}
                            href={href}
                            className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg px-1 text-[11px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink md:flex-row md:justify-start md:gap-2 md:px-3 md:text-[14px]"
                        >
                            <Icon size={16} aria-hidden />
                            {label}
                        </Link>
                    ))}
                </nav>
            </aside>
            <main className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-12">{children}</main>
        </div>
    );
}
