-- =============================================================================
-- Migration 0003: Finance & Home Bank, Health & Medicine, Roles & Parenting,
--                 Checklists, Routines, Goals, Wardrobe, Library, Relationships & Safety
-- =============================================================================

-- Finance & Home Bank
create table if not exists public.finance_accounts (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  account_type text not null default 'CHECKING',
  scope text not null default 'SHARED',
  institution_name text not null default '',
  balance_cents bigint not null default 0,
  annual_yield_percent double precision not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.finance_recurring_bills (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'UTILITIES',
  scope text not null default 'SHARED',
  amount_cents bigint not null default 0,
  due_day_of_month integer not null default 1,
  paid_this_month boolean not null default false,
  is_auto_pay boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.finance_credit_cards (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  nickname text not null,
  issuer text not null default '',
  scope text not null default 'SHARED',
  statement_balance_cents bigint not null default 0,
  credit_limit_cents bigint not null default 0,
  due_day_of_month integer not null default 1,
  apr_percent double precision not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.finance_transactions (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  account_id text not null default '',
  title text not null,
  category text not null default 'GENERAL',
  amount_cents bigint not null default 0,
  is_income boolean not null default false,
  receipt_photo_path text not null default '',
  occurred_date text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.home_bank_accounts (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '',
  member_name text not null default '',
  jar_type text not null default 'SPEND',
  balance_cents bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Health, Medications, Complaints & Family Medicine Cabinet
create table if not exists public.health_schedules (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '',
  member_name text not null default 'Family',
  name text not null,
  kind text not null default 'SUPPLEMENT',
  dosage text not null default '',
  instructions text not null default '',
  purpose text not null default '',
  frequency text not null default 'DAILY',
  reminder_times jsonb not null default '["08:00"]'::jsonb,
  reminder_enabled boolean not null default true,
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.health_dose_logs (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  schedule_id text not null,
  member_name text not null default '',
  medication_name text not null default '',
  date_key text not null,
  scheduled_time text not null default '08:00',
  status text not null default 'TAKEN',
  logged_at_millis bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.health_complaints (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '',
  member_name text not null default '',
  title text not null,
  body_area text not null default 'General',
  symptoms text not null default '',
  severity text not null default 'MILD',
  status text not null default 'ACTIVE',
  onset_date text not null default '',
  doctor_note text not null default '',
  treatments_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.medicine_cabinet (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  active_ingredient text not null default '',
  category text not null default 'PAIN_FEVER',
  is_alternative_remedy boolean not null default false,
  quantity_on_hand integer not null default 1,
  unit_label text not null default 'tablets',
  low_stock_threshold integer not null default 4,
  expiry_date_iso text not null default '',
  storage_location text not null default 'Medicine Cabinet',
  age_safety_notes text not null default '',
  assigned_member_name text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Household Roles & Child Training Preparedness
create table if not exists public.role_charters (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  member_id text not null default '',
  member_name text not null default '',
  household_mission text not null default '',
  roles_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.pre_birth_checklist (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  phase text not null default 'EARLY_PLANNING',
  title text not null,
  notes text not null default '',
  due_target text not null default '',
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.pre_birth_budget (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  category text not null default 'NURSERY_SLEEP',
  title text not null,
  estimated_cents bigint not null default 0,
  saved_cents bigint not null default 0,
  spent_cents bigint not null default 0,
  purchased boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.family_core_values (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  tagline text not null default '',
  why_it_matters text not null default '',
  modeling_notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.child_training_milestones (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  stage text not null default 'INFANT_0_1',
  focus_area text not null default 'CHARACTER',
  title text not null,
  coaching_tip text not null default '',
  mastered boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Productivity: Checklists, Routines, Goals & Projects
create table if not exists public.household_checklists (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  category text not null default 'GENERAL',
  items_json jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_routines (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  member_name text not null default 'Family',
  schedule_label text not null default 'Daily',
  steps_json jsonb not null default '[]'::jsonb,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_goals (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  owner_name text not null default '',
  progress_percent integer not null default 0,
  milestones_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Lifestyle: Wardrobe, Body Care, Library & Personal Growth, Relationships, Safety & Wishlists
create table if not exists public.wardrobe_items (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  owner_name text not null default '',
  name text not null,
  category text not null default 'TOPS',
  season text not null default 'ALL_YEAR',
  photo_storage_path text not null default '',
  is_favorite boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.library_books (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  author text not null default '',
  owner_name text not null default '',
  pages_read integer not null default 0,
  total_pages integer not null default 0,
  cover_storage_path text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.relationship_people (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'FAMILY',
  phone text not null default '',
  is_emergency_contact boolean not null default false,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.emergency_readiness (
  household_id uuid primary key references public.households(id) on delete cascade,
  hotlines_json jsonb not null default '[]'::jsonb,
  medical_cards_json jsonb not null default '[]'::jsonb,
  home_spots_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.space_wishlists (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  space_key text not null default 'GENERAL',
  title text not null,
  estimated_cents bigint not null default 0,
  is_purchased boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Supplemental Workspace Snapshots (for any custom/future domain extensions)
create table if not exists public.household_workspaces (
  household_id uuid not null references public.households(id) on delete cascade,
  domain_key text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (household_id, domain_key)
);

-- Apply strict household-member RLS to all migration 0003 tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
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
    execute format('alter table public.%I enable row level security', tbl);
    execute format('drop policy if exists "%s_member_access" on public.%I', tbl, tbl);
    execute format(
      'create policy "%s_member_access" on public.%I for all ' ||
      'using (public.is_household_member(household_id)) ' ||
      'with check (public.is_household_member(household_id))',
      tbl, tbl
    );
  end loop;
end $$;
