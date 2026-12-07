// One-off: puts back three file-scoped licences the first refresh run overwrote with repository-level
// answers. Same authenticated route as the refresh. Safe to run twice.
const url = process.env.SUPABASE_URL, anon = process.env.SUPABASE_ANON_KEY;
const lic = {
  "frontend-design": {
    "spdx": "Apache-2.0",
    "scope": "skills/frontend-design/LICENSE.txt in anthropics/skills",
    "source": "https://raw.githubusercontent.com/anthropics/skills/main/skills/frontend-design/LICENSE.txt",
    "checked_on": "2026-12-07"
  },
  "pptx": {
    "spdx": "Apache-2.0",
    "scope": "skills/pptx/LICENSE.txt in anthropics/skills",
    "source": "https://raw.githubusercontent.com/anthropics/skills/main/skills/pptx/LICENSE.txt",
    "checked_on": "2026-12-07"
  },
  "skill-creator": {
    "spdx": "Apache-2.0",
    "scope": "skills/skill-creator/LICENSE.txt in anthropics/skills",
    "source": "https://raw.githubusercontent.com/anthropics/skills/main/skills/skill-creator/LICENSE.txt",
    "checked_on": "2026-12-07"
  }
};
const r = await fetch(`${url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email: process.env.SUPABASE_ADMIN_EMAIL, password: process.env.SUPABASE_ADMIN_PASSWORD }) });
if (!r.ok) throw new Error('sign-in refused: ' + r.status);
const token = (await r.json()).access_token;
for (const [id, license] of Object.entries(lic)) {
    const res = await fetch(`${url}/rest/v1/skills?id=eq.${id}`, { method: 'PATCH', headers: { apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json', prefer: 'return=minimal' }, body: JSON.stringify({ license }) });
    console.log(id, res.status);
    if (!res.ok) process.exitCode = 1;
}
