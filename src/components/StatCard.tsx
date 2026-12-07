export function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
    return (
        <div className="border-t-2 border-ink pt-3">
            <p className="num text-[30px] leading-none md:text-[34px]">{value}</p>
            <p className="ui mt-2 text-[12.5px] leading-4 text-ink-2">{label}</p>
            {note ? <p className="ui mt-1 text-[11.5px] leading-4 text-ink-3">{note}</p> : null}
        </div>
    );
}
