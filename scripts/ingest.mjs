#!/usr/bin/env node
// Refresh repo stars from the GitHub API. Never touches hand-written fields.
import { readFile, writeFile } from 'node:fs/promises';

const write = process.argv.includes('--write');
const path = 'content/skills.json';
const skills = JSON.parse(await readFile(path, 'utf8'));
const repos = [...new Set(skills.map((s) => new URL(s.links.repo).pathname.replace(/^\//, '').split('/').slice(0, 2).join('/')))];
const stars = new Map();

for (const repo of repos) {
    const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: { 'user-agent': 'skillatlas-ingest' } });
    if (!res.ok) {
        console.warn(`skip ${repo}: ${res.status}`);
        continue;
    }
    const data = await res.json();
    stars.set(repo, data.stargazers_count);
    console.log(`${repo}: ${data.stargazers_count} stars, pushed ${data.pushed_at}`);
}

let changed = 0;
for (const skill of skills) {
    const repo = new URL(skill.links.repo).pathname.replace(/^\//, '').split('/').slice(0, 2).join('/');
    const value = stars.get(repo);
    if (typeof value === 'number' && skill.popularity.repo_stars !== value) {
        skill.popularity.repo_stars = value;
        changed += 1;
    }
}
console.log(`${changed} entries updated${write ? '' : ' (dry run, pass --write)'}`);
if (write && changed > 0) await writeFile(path, `${JSON.stringify(skills, null, 2)}\n`);
