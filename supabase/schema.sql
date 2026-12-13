-- =============================================================================
-- FamilyOS — Complete Unified Supabase Database Schema
-- Matches migrations 202612110001..202612110004 in supabase/migrations/
-- Run via `supabase db push` OR paste directly into Supabase SQL Editor.
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Core Identity, Households, Members, Settings & Governance
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'FamilyOS Home',
  invite_code text not null unique,
  currency_symbol text not null default '$',
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  member_id text not null,
  display_name text not null default 'Household Member',
  role text not null default 'Member',
  is_admin boolean not null default false,
  avatar_color_hex text not null default '#1E1B4B',
  roles_visibility_mode text not null default 'ALL_MEMBERS'
    check (roles_visibility_mode in ('ALL_MEMBERS', 'OWN_ONLY', 'HIDDEN')),
  permissions_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, member_id)
);

create index if not exists idx_household_members_user_id on public.household_members(user_id);

create table if not exists public.household_settings (
  household_id uuid primary key references public.households(id) on delete cascade,
  branding_json jsonb not null default '{}'::jsonb,
  quiet_hours_json jsonb not null default '{}'::jsonb,
  rules_json jsonb not null default '[]'::jsonb,
  preferences_json jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_audit_logs (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  actor_name text not null default '',
  action text not null,
  summary text not null default '',
  occurred_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_activity_events (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  category text not null default 'GENERAL',
  action text not null default 'UPDATED',
  actor_name text not null default '',
  summary text not null default '',
  deep_link text not null default '',
  occurred_at timestamptz not null default now(),
  primary key (household_id, id)
);

create or replace function public.is_household_member(target_household_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id and hm.user_id = auth.uid()
  );
$$;

create or replace function public.is_household_admin(target_household_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members hm
    where hm.household_id = target_household_id and hm.user_id = auth.uid() and hm.is_admin = true
  );
$$;

create or replace function public.create_household_with_owner(
  p_name text,
  p_display_name text default 'Household Admin'
) returns public.households language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_household public.households;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.households (name, invite_code, owner_user_id)
  values (coalesce(nullif(trim(p_name), ''), 'FamilyOS Home'), v_code, v_uid)
  returning * into v_household;

  insert into public.household_members (household_id, user_id, member_id, display_name, role, is_admin, roles_visibility_mode)
  values (v_household.id, v_uid, 'owner_' || replace(v_uid::text, '-', ''), coalesce(nullif(trim(p_display_name), ''), 'Household Admin'), 'Admin', true, 'ALL_MEMBERS');

  insert into public.household_settings (household_id, updated_by) values (v_household.id, v_uid) on conflict do nothing;
  return v_household;
end;
$$;

create or replace function public.join_household_by_code(
  p_invite_code text,
  p_display_name text default 'Family Member',
  p_role text default 'Member'
) returns public.households language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_household public.households;
begin
  if v_uid is null then raise exception 'Authentication required'; end if;
  select * into v_household from public.households where upper(invite_code) = upper(trim(p_invite_code)) limit 1;
  if v_household.id is null then raise exception 'Invalid household invite code'; end if;
  insert into public.household_members (household_id, user_id, member_id, display_name, role, is_admin, roles_visibility_mode)
  values (v_household.id, v_uid, 'user_' || replace(v_uid::text, '-', ''), coalesce(nullif(trim(p_display_name), ''), 'Family Member'), coalesce(nullif(trim(p_role), ''), 'Member'), false, 'ALL_MEMBERS')
  on conflict (household_id, member_id) do update set user_id = excluded.user_id, display_name = excluded.display_name, updated_at = now();
  return v_household;
end;
$$;

-- 2. Operations: Kitchen, Chores, Maintenance, Notes & Calendar
create table if not exists public.recipes (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, category text not null default 'DINNER', prep_minutes integer not null default 20,
  servings integer not null default 4, image_storage_path text not null default '',
  ingredients_json jsonb not null default '[]'::jsonb, instructions_json jsonb not null default '[]'::jsonb,
  tags_json jsonb not null default '[]'::jsonb, is_favorite boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.planned_meals (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  date_iso text not null, meal_slot text not null default 'DINNER', recipe_id text not null default '',
  recipe_title text not null default '', prep_status text not null default 'PLANNED',
  assigned_member_name text not null default '', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.inventory_items (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, category text not null default 'PANTRY', quantity double precision not null default 1,
  unit text not null default 'pcs', storage_location text not null default 'Pantry',
  expiration_date text not null default '', needs_restock boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.groceries (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, category text not null default 'Pantry', quantity double precision not null default 1,
  unit text not null default 'pcs', is_purchased boolean not null default false,
  storage_location text not null default '', restock_reason text not null default 'Manual',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.food_waste_records (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  item_name text not null, reason text not null default '', estimated_cost_cents integer not null default 0,
  recorded_date text not null default '', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.chores (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, zone text not null default 'GENERAL', assigned_member_name text not null default '',
  due_date text not null default '', due_time text not null default '', points integer not null default 15,
  status text not null default 'PENDING', is_deleted boolean not null default false,
  proof_photo_path text not null default '', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.chore_rewards (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, points_cost integer not null default 50, description text not null default '',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.chore_supplies (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, quantity double precision not null default 1, unit text not null default 'pcs',
  stock_level text not null default 'IN_STOCK', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.maintenance_tasks (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, system_category text not null default 'GENERAL', assigned_member_name text not null default '',
  due_date text not null default '', schedule_type text not null default 'SEASONAL',
  status text not null default 'PENDING', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_notes (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, body text not null default '', is_completed boolean not null default false,
  is_pinned boolean not null default false, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.calendar_events (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, date_iso text not null, time_label text not null default '',
  category text not null default 'FAMILY', notes text not null default '',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

-- 3. Finance, Health, Roles & Parenting, Productivity, Lifestyle & Safety
create table if not exists public.finance_accounts (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, account_type text not null default 'CHECKING', scope text not null default 'SHARED',
  institution_name text not null default '', balance_cents bigint not null default 0,
  annual_yield_percent double precision not null default 0, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.finance_recurring_bills (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, category text not null default 'UTILITIES', scope text not null default 'SHARED',
  amount_cents bigint not null default 0, due_day_of_month integer not null default 1,
  paid_this_month boolean not null default false, is_auto_pay boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.finance_credit_cards (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  nickname text not null, issuer text not null default '', scope text not null default 'SHARED',
  statement_balance_cents bigint not null default 0, credit_limit_cents bigint not null default 0,
  due_day_of_month integer not null default 1, apr_percent double precision not null default 0,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.finance_transactions (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  account_id text not null default '', title text not null, category text not null default 'GENERAL',
  amount_cents bigint not null default 0, is_income boolean not null default false,
  receipt_photo_path text not null default '', occurred_date text not null default '',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.home_bank_accounts (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '', member_name text not null default '',
  jar_type text not null default 'SPEND', balance_cents bigint not null default 0,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.health_schedules (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '', member_name text not null default 'Family', name text not null,
  kind text not null default 'SUPPLEMENT', dosage text not null default '', instructions text not null default '',
  purpose text not null default '', frequency text not null default 'DAILY',
  reminder_times jsonb not null default '["08:00"]'::jsonb, reminder_enabled boolean not null default true,
  active boolean not null default true, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.health_dose_logs (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  schedule_id text not null, member_name text not null default '', medication_name text not null default '',
  date_key text not null, scheduled_time text not null default '08:00', status text not null default 'TAKEN',
  logged_at_millis bigint not null default 0, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.health_complaints (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '', member_name text not null default '', title text not null,
  body_area text not null default 'General', symptoms text not null default '',
  severity text not null default 'MILD', status text not null default 'ACTIVE',
  onset_date text not null default '', doctor_note text not null default '',
  treatments_json jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.medicine_cabinet (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, active_ingredient text not null default '', category text not null default 'PAIN_FEVER',
  is_alternative_remedy boolean not null default false, quantity_on_hand integer not null default 1,
  unit_label text not null default 'tablets', low_stock_threshold integer not null default 4,
  expiry_date_iso text not null default '', storage_location text not null default 'Medicine Cabinet',
  age_safety_notes text not null default '', assigned_member_name text not null default '',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.role_charters (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '', member_name text not null default '',
  household_mission text not null default '', roles_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.pre_birth_checklist (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  phase text not null default 'EARLY_PLANNING', title text not null, notes text not null default '',
  due_target text not null default '', completed boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.pre_birth_budget (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  category text not null default 'NURSERY_SLEEP', title text not null,
  estimated_cents bigint not null default 0, saved_cents bigint not null default 0,
  spent_cents bigint not null default 0, purchased boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.family_core_values (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, tagline text not null default '', why_it_matters text not null default '',
  modeling_notes text not null default '', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.child_training_milestones (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  stage text not null default 'INFANT_0_1', focus_area text not null default 'CHARACTER',
  title text not null, coaching_tip text not null default '', mastered boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.household_checklists (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, category text not null default 'GENERAL', items_json jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false, archived boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.household_routines (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, member_name text not null default 'Family', schedule_label text not null default 'Daily',
  steps_json jsonb not null default '[]'::jsonb, archived boolean not null default false,
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.household_goals (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, owner_name text not null default '', progress_percent integer not null default 0,
  milestones_json jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.wardrobe_items (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  owner_name text not null default '', name text not null, category text not null default 'TOPS',
  season text not null default 'ALL_YEAR', photo_storage_path text not null default '',
  is_favorite boolean not null default false, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.library_books (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  title text not null, author text not null default '', owner_name text not null default '',
  pages_read integer not null default 0, total_pages integer not null default 0,
  cover_storage_path text not null default '', updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.relationship_people (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  name text not null, category text not null default 'FAMILY', phone text not null default '',
  is_emergency_contact boolean not null default false, notes text not null default '',
  updated_at timestamptz not null default now(), primary key (household_id, id)
);

create table if not exists public.emergency_readiness (
  household_id uuid primary key references public.households(id) on delete cascade,
  hotlines_json jsonb not null default '[]'::jsonb, medical_cards_json jsonb not null default '[]'::jsonb,
  home_spots_json jsonb not null default '[]'::jsonb, updated_at timestamptz not null default now()
);

create table if not exists public.space_wishlists (
  id text not null, household_id uuid not null references public.households(id) on delete cascade,
  space_key text not null default 'GENERAL', title text not null, estimated_cents bigint not null default 0,
  is_purchased boolean not null default false, updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_workspaces (
  household_id uuid not null references public.households(id) on delete cascade,
  domain_key text not null, payload jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null, updated_at timestamptz not null default now(),
  primary key (household_id, domain_key)
);

-- 4. RLS on all tables
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_settings enable row level security;
drop policy if exists "households_select_member" on public.households;
create policy "households_select_member" on public.households for select using (public.is_household_member(id) or owner_user_id = auth.uid());
drop policy if exists "households_update_admin" on public.households;
create policy "households_update_admin" on public.households for update using (public.is_household_admin(id));
drop policy if exists "members_select_same_household" on public.household_members;
create policy "members_select_same_household" on public.household_members for select using (public.is_household_member(household_id));
drop policy if exists "members_update_self_or_admin" on public.household_members;
create policy "members_update_self_or_admin" on public.household_members for update using (user_id = auth.uid() or public.is_household_admin(household_id));
drop policy if exists "members_insert_delete_admin" on public.household_members;
create policy "members_insert_delete_admin" on public.household_members for all using (public.is_household_admin(household_id)) with check (public.is_household_admin(household_id));
drop policy if exists "settings_member_read" on public.household_settings;
create policy "settings_member_read" on public.household_settings for select using (public.is_household_member(household_id));
drop policy if exists "settings_admin_write" on public.household_settings;
create policy "settings_admin_write" on public.household_settings for all using (public.is_household_admin(household_id)) with check (public.is_household_admin(household_id));

do $$
declare tbl text;
begin
  foreach tbl in array array[
    'admin_audit_logs','household_activity_events','recipes','planned_meals','inventory_items','groceries','food_waste_records',
    'chores','chore_rewards','chore_supplies','maintenance_tasks','household_notes','calendar_events',
    'finance_accounts','finance_recurring_bills','finance_credit_cards','finance_transactions','home_bank_accounts',
    'health_schedules','health_dose_logs','health_complaints','medicine_cabinet',
    'role_charters','pre_birth_checklist','pre_birth_budget','family_core_values','child_training_milestones',
    'household_checklists','household_routines','household_goals','wardrobe_items','library_books',
    'relationship_people','emergency_readiness','space_wishlists','household_workspaces'
  ] loop
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "%s_member_access" on public.%I', tbl, tbl);
    execute format('create policy "%s_member_access" on public.%I for all using (public.is_household_member(household_id)) with check (public.is_household_member(household_id))', tbl, tbl);
  end loop;
end $$;

-- 5. Private Storage Bucket (`household-media`) + Household-Scoped RLS
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('household-media', 'household-media', false, 5242880, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = false, file_size_limit = 5242880;

drop policy if exists "household_media_select" on storage.objects;
create policy "household_media_select" on storage.objects for select using (bucket_id = 'household-media' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.is_household_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "household_media_insert" on storage.objects;
create policy "household_media_insert" on storage.objects for insert with check (bucket_id = 'household-media' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.is_household_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "household_media_update" on storage.objects;
create policy "household_media_update" on storage.objects for update using (bucket_id = 'household-media' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.is_household_member(((storage.foldername(name))[1])::uuid));
drop policy if exists "household_media_delete" on storage.objects;
create policy "household_media_delete" on storage.objects for delete using (bucket_id = 'household-media' and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$' and public.is_household_member(((storage.foldername(name))[1])::uuid));

-- 6. Realtime Publications + Live Verifier RPC
do $$
declare tbl text;
begin
  foreach tbl in array array[
    'households','household_members','recipes','planned_meals','inventory_items','groceries','chores',
    'maintenance_tasks','household_notes','calendar_events','finance_accounts','finance_recurring_bills',
    'finance_credit_cards','finance_transactions','home_bank_accounts','health_schedules','health_dose_logs',
    'health_complaints','medicine_cabinet','role_charters','pre_birth_checklist','pre_birth_budget',
    'family_core_values','child_training_milestones','household_checklists','household_routines','household_goals',
    'wardrobe_items','library_books','relationship_people','emergency_readiness','space_wishlists','household_workspaces'
  ] loop
    begin execute format('alter publication supabase_realtime add table public.%I', tbl); exception when duplicate_object then null; end;
  end loop;
end $$;

create or replace function public.verify_familyos_deployment()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_expected_tables text[] := array[
    'households','household_members','household_settings','recipes','planned_meals','inventory_items','groceries',
    'chores','maintenance_tasks','household_notes','calendar_events','finance_accounts','finance_recurring_bills',
    'finance_credit_cards','finance_transactions','home_bank_accounts','health_schedules','health_dose_logs',
    'health_complaints','medicine_cabinet','role_charters','pre_birth_checklist','pre_birth_budget',
    'family_core_values','child_training_milestones','household_checklists','household_routines','household_goals',
    'wardrobe_items','library_books','relationship_people','emergency_readiness','space_wishlists','household_workspaces'
  ];
  v_tbl text; v_present integer := 0; v_rls integer := 0; v_missing text[] := array[]::text[];
  v_bucket boolean := false; v_rt integer := 0;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  foreach v_tbl in array v_expected_tables loop
    if exists (select 1 from pg_tables where schemaname = 'public' and tablename = v_tbl) then
      v_present := v_present + 1;
      if exists (select 1 from pg_tables where schemaname = 'public' and tablename = v_tbl and rowsecurity = true) then v_rls := v_rls + 1; end if;
    else v_missing := array_append(v_missing, v_tbl); end if;
  end loop;
  select exists (select 1 from storage.buckets where id = 'household-media' and public = false) into v_bucket;
  select count(*) into v_rt from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public';
  return jsonb_build_object(
    'schema_version','202612110004','expected_tables',array_length(v_expected_tables,1),'present_tables',v_present,
    'rls_enabled_tables',v_rls,'missing_tables',to_jsonb(v_missing),'storage_bucket_ready',v_bucket,
    'realtime_tables_count',v_rt,'verified_at',now()
  );
end;
$$;
