-- SkillAtlas data layer. Source of truth for the catalogue; the site builds from it.

create type entry_status as enum ('published', 'pending', 'retired');

create table categories (
  id text primary key,
  label text not null,
  description text not null,
  sort_order int not null default 0
);

create table skills (
  id text primary key,
  name text not null,
  author text not null,
  category text not null references categories (id),
  one_liner text not null,
  what_it_is text not null,
  use_when text not null,
  install text not null check (install like 'npx skills add %'),
  links jsonb not null default '{}'::jsonb,
  popularity jsonb not null default '{}'::jsonb,
  quality jsonb not null default '{}'::jsonb,
  trend jsonb not null default '{}'::jsonb,
  license jsonb,
  media jsonb,
  opinions jsonb not null default '[]'::jsonb,
  status entry_status not null default 'pending',
  source_key text unique,
  provenance jsonb not null default '{}'::jsonb,
  first_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index skills_status_idx on skills (status);
create index skills_category_idx on skills (category);

create table comparisons (
  "group" text primary key,
  members text[] not null,
  pairs jsonb not null default '[]'::jsonb,
  verdict text not null,
  status entry_status not null default 'published',
  updated_at timestamptz not null default now()
);

create table audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  action text not null,
  actor text not null,
  diff jsonb,
  at timestamptz not null default now()
);

create table job_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  source text,
  found int not null default 0,
  added int not null default 0,
  rejected int not null default 0,
  ok boolean not null default false,
  note text
);

-- Keep updated_at honest.
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger skills_touch before update on skills
for each row execute function touch_updated_at();

create trigger comparisons_touch before update on comparisons
for each row execute function touch_updated_at();

-- Audit every change to a published entry.
create or replace function log_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into audit_log (table_name, row_id, action, actor, diff)
  values (
    tg_table_name,
    coalesce(new.id, old.id)::text,
    lower(tg_op),
    coalesce(current_setting('request.jwt.claims', true)::jsonb ->> 'email', 'system'),
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end
  );
  return null;
end;
$$;

create trigger skills_audit after insert or update or delete on skills
for each row execute function log_change();

-- Read access for the site, write access for signed-in admins only.
alter table categories enable row level security;
alter table skills enable row level security;
alter table comparisons enable row level security;
alter table audit_log enable row level security;
alter table job_runs enable row level security;

create policy "public reads categories" on categories for select using (true);
create policy "public reads published skills" on skills for select using (status = 'published');
create policy "public reads published comparisons" on comparisons for select using (status = 'published');

create policy "admins read all skills" on skills for select to authenticated using (true);
create policy "admins write skills" on skills for insert to authenticated with check (true);
create policy "admins update skills" on skills for update to authenticated using (true) with check (true);
create policy "admins delete skills" on skills for delete to authenticated using (true);
create policy "admins read all comparisons" on comparisons for select to authenticated using (true);
create policy "admins write comparisons" on comparisons for insert to authenticated with check (true);
create policy "admins update comparisons" on comparisons for update to authenticated using (true) with check (true);
create policy "admins read audit" on audit_log for select to authenticated using (true);
create policy "admins read job runs" on job_runs for select to authenticated using (true);
