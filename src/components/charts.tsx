import { formatCount } from '@/lib/rank';

type Row = { name: string; value: number };

export function BarList({ data, unit }: { data: Row[]; unit: string }) {
    const max = Math.max(...data.map((d) => d.value), 1);
    return (
        <ul className="space-y-2.5">
            {data.map((d) => (
                <li key={d.name} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3">
                    <span className="truncate font-mono text-[12px] text-ink-2">{d.name}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <span
                            className="block h-full rounded-full bg-gradient-to-r from-accent-2 to-accent"
                            style={{ width: `${Math.max(2, (d.value / max) * 100)}%` }}
                        />
                    </span>
                    <span className="num w-14 text-right text-[12px] text-ink">{formatCount(d.value)}</span>
                </li>
            ))}
            <li className="pt-1 text-[11px] text-ink-3">Bars scaled to the largest value. Unit: {unit}.</li>
        </ul>
    );
}

export function CategoryBars({ data }: { data: Row[] }) {
    const sorted = [...data].sort((a, b) => a.value - b.value || a.name.localeCompare(b.name));
    const max = Math.max(...sorted.map((d) => d.value), 1);
    return (
        <ul className="space-y-2">
            {sorted.map((d) => (
                <li key={d.name} className="grid grid-cols-[minmax(0,9.5rem)_1fr_1.25rem] items-center gap-3">
                    <span className="truncate text-[12px] text-ink-2">{d.name}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <span
                            className="block h-full rounded-full bg-accent"
                            style={{ width: `${Math.max(4, (d.value / max) * 100)}%` }}
                        />
                    </span>
                    <span className="num text-right text-[12px] text-ink">{d.value}</span>
                </li>
            ))}
        </ul>
    );
}
