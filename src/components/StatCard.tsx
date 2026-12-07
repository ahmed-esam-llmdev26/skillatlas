export function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="card p-4">
            <p className="text-[12px] uppercase tracking-wide text-ink-2">{label}</p>
            <p className="num mt-2 text-[26px] leading-none">{value}</p>
            {note ? <p className="mt-2 text-[12px] text-ink-2">{note}</p> : null}
        </div>
    );
}
