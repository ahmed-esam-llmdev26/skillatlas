import { skills, comparisons, categories } from '../src/lib/data';

const installs = skills.reduce((n, s) => n + s.popularity.installs, 0);
console.log(`skills: ${skills.length}`);
console.log(`categories: ${categories.length}`);
console.log(`comparisons: ${comparisons.length} (${comparisons.reduce((n, c) => n + c.pairs.length, 0)} pairs)`);
console.log(`total installs: ${installs.toLocaleString('en-US')}`);
const missing = {
    licence: skills.filter((s) => !s.license).length,
    opinions: skills.filter((s) => s.opinions.length === 0).length,
    screenshot: skills.filter((s) => !s.media).length,
};
console.log('open gaps:', missing);
