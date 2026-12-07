/**
 * The database can hold entries that are not ready to publish: a row typed into
 * the dashboard, or one the hourly job found and nobody has finished yet. The
 * site is built from content/skills.json, so drop anything that does not satisfy
 * the published schema instead of letting one thin row break the whole build.
 * Dropped rows are named in the build log so they can be finished and published.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { skillSchema } from '../src/lib/schema';

const path = 'content/skills.json';
const rows: unknown[] = JSON.parse(readFileSync(path, 'utf8'));

const kept: unknown[] = [];
const dropped: { id: string; reason: string }[] = [];

for (const row of rows) {
    const parsed = skillSchema.safeParse(row);
    if (parsed.success) {
        kept.push(parsed.data);
    } else {
        const first = parsed.error.issues[0];
        const id = typeof (row as { id?: unknown }).id === 'string' ? (row as { id: string }).id : '(no id)';
        dropped.push({ id, reason: `${first.path.join('.') || 'row'}: ${first.message}` });
    }
}

writeFileSync(path, `${JSON.stringify(kept, null, 2)}\n`);

console.log(`filter: kept ${kept.length} of ${rows.length} entries`);
for (const d of dropped) console.log(`  held back ${d.id} - ${d.reason}`);
