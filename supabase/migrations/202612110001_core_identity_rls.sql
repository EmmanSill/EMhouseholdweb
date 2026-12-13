-- =============================================================================
-- Migration 0001: Core Identity, Households, Governance, Audit & Zero-Trust RLS
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Households
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'FamilyOS Home',
  invite_code text not null unique,
  currency_symbol text not null default '$',
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Household Members & Permissions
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

create index if not exists idx_household_members_user_id
  on public.household_members(user_id);

-- 3. Household Settings & Branding
create table if not exists public.household_settings (
  household_id uuid primary key references public.households(id) on delete cascade,
  branding_json jsonb not null default '{}'::jsonb,
  quiet_hours_json jsonb not null default '{}'::jsonb,
  rules_json jsonb not null default '[]'::jsonb,
  preferences_json jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 4. Admin Audit Logs & Household Activity Feed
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

-- 5. Security Helper Functions (SECURITY DEFINER with locked search_path)
create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
  );
$$;

create or replace function public.is_household_admin(target_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = target_household_id
      and hm.user_id = auth.uid()
      and hm.is_admin = true
  );
$$;

-- 6. Safe Onboarding RPCs (work under strict zero-trust RLS)
create or replace function public.create_household_with_owner(
  p_name text,
  p_display_name text default 'Household Admin'
)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_household public.households;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));

  insert into public.households (name, invite_code, owner_user_id)
  values (coalesce(nullif(trim(p_name), ''), 'FamilyOS Home'), v_code, v_uid)
  returning * into v_household;

  insert into public.household_members (
    household_id, user_id, member_id, display_name, role, is_admin, roles_visibility_mode
  ) values (
    v_household.id,
    v_uid,
    'owner_' || replace(v_uid::text, '-', ''),
    coalesce(nullif(trim(p_display_name), ''), 'Household Admin'),
    'Admin',
    true,
    'ALL_MEMBERS'
  );

  insert into public.household_settings (household_id, updated_by)
  values (v_household.id, v_uid)
  on conflict (household_id) do nothing;

  return v_household;
end;
$$;

create or replace function public.join_household_by_code(
  p_invite_code text,
  p_display_name text default 'Family Member',
  p_role text default 'Member'
)
returns public.households
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_household public.households;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_household
  from public.households
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_household.id is null then
    raise exception 'Invalid household invite code';
  end if;

  insert into public.household_members (
    household_id, user_id, member_id, display_name, role, is_admin, roles_visibility_mode
  ) values (
    v_household.id,
    v_uid,
    'user_' || replace(v_uid::text, '-', ''),
    coalesce(nullif(trim(p_display_name), ''), 'Family Member'),
    coalesce(nullif(trim(p_role), ''), 'Member'),
    false,
    'ALL_MEMBERS'
  )
  on conflict (household_id, member_id) do update
    set user_id = excluded.user_id,
        display_name = excluded.display_name,
        updated_at = now();

  return v_household;
end;
$$;

-- 7. Enable RLS on Core Tables
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_settings enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.household_activity_events enable row level security;

drop policy if exists "households_select_member" on public.households;
create policy "households_select_member" on public.households
  for select using (public.is_household_member(id) or owner_user_id = auth.uid());

drop policy if exists "households_update_admin" on public.households;
create policy "households_update_admin" on public.households
  for update using (public.is_household_admin(id));

drop policy if exists "members_select_same_household" on public.household_members;
create policy "members_select_same_household" on public.household_members
  for select using (public.is_household_member(household_id));

drop policy if exists "members_update_self_or_admin" on public.household_members;
create policy "members_update_self_or_admin" on public.household_members
  for update using (user_id = auth.uid() or public.is_household_admin(household_id));

drop policy if exists "members_insert_delete_admin" on public.household_members;
create policy "members_insert_delete_admin" on public.household_members
  for all using (public.is_household_admin(household_id))
  with check (public.is_household_admin(household_id));

drop policy if exists "settings_member_read" on public.household_settings;
create policy "settings_member_read" on public.household_settings
  for select using (public.is_household_member(household_id));

drop policy if exists "settings_admin_write" on public.household_settings;
create policy "settings_admin_write" on public.household_settings
  for all using (public.is_household_admin(household_id))
  with check (public.is_household_admin(household_id));

drop policy if exists "audit_member_access" on public.admin_audit_logs;
create policy "audit_member_access" on public.admin_audit_logs
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists "activity_member_access" on public.household_activity_events;
create policy "activity_member_access" on public.household_activity_events
  for all using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
