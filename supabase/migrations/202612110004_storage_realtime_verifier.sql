-- =============================================================================
-- Migration 0004: Private Photo Storage Bucket, Realtime Publications & Live Verifier RPC
-- =============================================================================

-- 1. Private Household Media Storage Bucket (5 MiB max, image MIME allowlist)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'household-media',
  'household-media',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

-- Storage RLS: path must be `<household_id>/<space>/<filename>` and caller must belong to `<household_id>`
drop policy if exists "household_media_select" on storage.objects;
create policy "household_media_select" on storage.objects
  for select
  using (
    bucket_id = 'household-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "household_media_insert" on storage.objects;
create policy "household_media_insert" on storage.objects
  for insert
  with check (
    bucket_id = 'household-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "household_media_update" on storage.objects;
create policy "household_media_update" on storage.objects
  for update
  using (
    bucket_id = 'household-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "household_media_delete" on storage.objects;
create policy "household_media_delete" on storage.objects
  for delete
  using (
    bucket_id = 'household-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

-- 2. Enable Supabase Realtime Publications across all collaborative tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'households',
    'household_members',
    'recipes',
    'planned_meals',
    'inventory_items',
    'groceries',
    'chores',
    'maintenance_tasks',
    'household_notes',
    'calendar_events',
    'finance_accounts',
    'finance_recurring_bills',
    'finance_credit_cards',
    'finance_transactions',
    'home_bank_accounts',
    'health_schedules',
    'health_dose_logs',
    'health_complaints',
    'medicine_cabinet',
    'role_charters',
    'pre_birth_checklist',
    'pre_birth_budget',
    'family_core_values',
    'child_training_milestones',
    'household_checklists',
    'household_routines',
    'household_goals',
    'wardrobe_items',
    'library_books',
    'relationship_people',
    'emergency_readiness',
    'space_wishlists',
    'household_workspaces'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- 3. In-App Live Database Deployment Verifier RPC (callable by authenticated users)
create or replace function public.verify_familyos_deployment()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected_tables text[] := array[
    'households', 'household_members', 'household_settings',
    'recipes', 'planned_meals', 'inventory_items', 'groceries',
    'chores', 'maintenance_tasks', 'household_notes', 'calendar_events',
    'finance_accounts', 'finance_recurring_bills', 'finance_credit_cards', 'finance_transactions', 'home_bank_accounts',
    'health_schedules', 'health_dose_logs', 'health_complaints', 'medicine_cabinet',
    'role_charters', 'pre_birth_checklist', 'pre_birth_budget', 'family_core_values', 'child_training_milestones',
    'household_checklists', 'household_routines', 'household_goals',
    'wardrobe_items', 'library_books', 'relationship_people', 'emergency_readiness', 'space_wishlists',
    'household_workspaces'
  ];
  v_tbl text;
  v_present_count integer := 0;
  v_rls_count integer := 0;
  v_missing text[] := array[]::text[];
  v_bucket_ready boolean := false;
  v_realtime_count integer := 0;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  foreach v_tbl in array v_expected_tables loop
    if exists (
      select 1 from pg_tables
      where schemaname = 'public' and tablename = v_tbl
    ) then
      v_present_count := v_present_count + 1;
      if exists (
        select 1 from pg_tables
        where schemaname = 'public' and tablename = v_tbl and rowsecurity = true
      ) then
        v_rls_count := v_rls_count + 1;
      end if;
    else
      v_missing := array_append(v_missing, v_tbl);
    end if;
  end loop;

  select exists (
    select 1 from storage.buckets where id = 'household-media' and public = false
  ) into v_bucket_ready;

  select count(*) into v_realtime_count
  from pg_publication_tables
  where pubname = 'supabase_realtime' and schemaname = 'public';

  return jsonb_build_object(
    'schema_version', '202612110004',
    'expected_tables', array_length(v_expected_tables, 1),
    'present_tables', v_present_count,
    'rls_enabled_tables', v_rls_count,
    'missing_tables', to_jsonb(v_missing),
    'storage_bucket_ready', v_bucket_ready,
    'realtime_tables_count', v_realtime_count,
    'verified_at', now()
  );
end;
$$;
