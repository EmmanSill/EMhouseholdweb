-- =============================================================================
-- Migration 0002: Kitchen & Meal Planning, Chores, Home Maintenance & Calendar
-- =============================================================================

-- Kitchen: Recipes, Meal Plans, Pantry Inventory, Groceries & Waste Logs
create table if not exists public.recipes (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  category text not null default 'DINNER',
  prep_minutes integer not null default 20,
  servings integer not null default 4,
  image_storage_path text not null default '',
  ingredients_json jsonb not null default '[]'::jsonb,
  instructions_json jsonb not null default '[]'::jsonb,
  tags_json jsonb not null default '[]'::jsonb,
  is_favorite boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.planned_meals (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  date_iso text not null,
  meal_slot text not null default 'DINNER',
  recipe_id text not null default '',
  recipe_title text not null default '',
  prep_status text not null default 'PLANNED',
  assigned_member_name text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.inventory_items (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'PANTRY',
  quantity double precision not null default 1,
  unit text not null default 'pcs',
  storage_location text not null default 'Pantry',
  expiration_date text not null default '',
  needs_restock boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.groceries (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'Pantry',
  quantity double precision not null default 1,
  unit text not null default 'pcs',
  is_purchased boolean not null default false,
  storage_location text not null default '',
  restock_reason text not null default 'Manual',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.food_waste_records (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  item_name text not null,
  reason text not null default '',
  estimated_cost_cents integer not null default 0,
  recorded_date text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Chores, Supplies, Rewards & Logs
create table if not exists public.chores (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  zone text not null default 'GENERAL',
  assigned_member_name text not null default '',
  due_date text not null default '',
  due_time text not null default '',
  points integer not null default 15,
  status text not null default 'PENDING',
  is_deleted boolean not null default false,
  proof_photo_path text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.chore_rewards (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  points_cost integer not null default 50,
  description text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.chore_supplies (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  quantity double precision not null default 1,
  unit text not null default 'pcs',
  stock_level text not null default 'IN_STOCK',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Home Maintenance, Household Notes & Family Calendar
create table if not exists public.maintenance_tasks (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  system_category text not null default 'GENERAL',
  assigned_member_name text not null default '',
  due_date text not null default '',
  schedule_type text not null default 'SEASONAL',
  status text not null default 'PENDING',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.household_notes (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  body text not null default '',
  is_completed boolean not null default false,
  is_pinned boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

create table if not exists public.calendar_events (
  id text not null,
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  date_iso text not null,
  time_label text not null default '',
  category text not null default 'FAMILY',
  notes text not null default '',
  updated_at timestamptz not null default now(),
  primary key (household_id, id)
);

-- Apply strict household-member RLS to all migration 0002 tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'recipes',
    'planned_meals',
    'inventory_items',
    'groceries',
    'food_waste_records',
    'chores',
    'chore_rewards',
    'chore_supplies',
    'maintenance_tasks',
    'household_notes',
    'calendar_events'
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
