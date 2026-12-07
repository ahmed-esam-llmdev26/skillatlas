export function PageHeader({ title, intro, meta }: { title: string; intro?: string; meta?: string }) {
    return (
        <header className="mb-10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
                <h1 className="max-w-[24ch] text-[38px] md:text-[54px]">{title}</h1>
                {meta ? <p className="ui num text-[12.5px] text-ink-3">{meta}</p> : null}
            </div>
            {intro ? <p className="mt-5 max-w-[64ch] text-[17px] leading-[1.7] text-ink-2">{intro}</p> : null}
        </header>
    );
}
