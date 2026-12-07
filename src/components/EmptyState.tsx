export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
    return (
        <div className="rounded-lg border border-dashed border-line bg-surface-2/40 p-4">
            <p className="text-[13px] font-medium text-ink">{title}</p>
            {children ? <p className="mt-1 text-[13px] leading-6 text-ink-2">{children}</p> : null}
        </div>
    );
}
