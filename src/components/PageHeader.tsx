export function PageHeader({ title, intro, meta }: { title: string; intro?: string; meta?: string }) {
    return (
        <header className="mb-8 border-b border-line pb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h1 className="text-[32px] leading-tight md:text-[40px]">{title}</h1>
                {meta ? <span className="chip">{meta}</span> : null}
            </div>
            {intro ? <p className="mt-3 max-w-[68ch] text-[15px] text-ink-2">{intro}</p> : null}
        </header>
    );
}
