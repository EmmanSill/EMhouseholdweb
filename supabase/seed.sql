-- =============================================================================
-- FamilyOS — Optional Local Development Seed Verification
-- Safe no-op in production; prints deployed table & storage bucket readiness.
-- =============================================================================

do $$
declare
  v_tables integer;
  v_bucket boolean;
begin
  select count(*) into v_tables
  from pg_tables
  where schemaname = 'public';

  select exists (select 1 from storage.buckets where id = 'household-media') into v_bucket;

  raise notice 'FamilyOS Supabase Seed Check: % public tables present, household-media bucket ready = %', v_tables, v_bucket;
end $$;
