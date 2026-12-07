export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
    return (
        <div className="border-l-2 border-ink-3 py-1 pl-4">
            <p className="ui text-[13.5px] leading-5 text-ink">{title}</p>
            {children ? <p className="mt-1 max-w-[60ch] text-[14px] leading-6 text-ink-2">{children}</p> : null}
        </div>
    );
}
