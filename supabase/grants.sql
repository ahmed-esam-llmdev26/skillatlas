grant usage on schema public to anon, authenticated;
grant select on public.categories, public.skills, public.comparisons to anon;
grant select, insert, update, delete on public.skills, public.comparisons, public.categories to authenticated;
grant select on public.audit_log, public.job_runs to authenticated;
grant usage, select on all sequences in schema public to authenticated;
select (select count(*) from skills) as skills, (select count(*) from categories) as categories, (select count(*) from comparisons) as comparisons;
