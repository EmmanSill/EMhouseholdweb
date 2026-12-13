import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabaseClient';
import type {
  CalendarEvent,
  ChoreTask,
  FamilyMember,
  FamilyOSState,
  FinanceAccount,
  GroceryItem,
  GrowthGoal,
  HealthSchedule,
  HomeBankJar,
  HouseholdNote,
  InventoryItem,
  LibraryBook,
  MaintenanceTask,
  PlannedMeal,
  PreBirthItem,
  Recipe,
  RecurringBill,
  RelationshipPerson,
  RoleCharter,
  MedicineCabinetItem,
} from '../types/familyos';

export interface CloudHouseholdInfo {
  id: string;
  name: string;
  inviteCode: string;
  currencySymbol: string;
  ownerUserId: string;
}

export interface DeploymentVerification {
  schema_version: string;
  expected_tables: number;
  present_tables: number;
  rls_enabled_tables: number;
  missing_tables: string[];
  storage_bucket_ready: boolean;
  realtime_tables_count: number;
  verified_at: string;
}

function todayIsoKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function cleanText(value: string, maxLen = 240): string {
  return value.trim().slice(0, maxLen);
}

function normalizeInviteCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
}

export async function fetchUserHouseholds(userId: string): Promise<CloudHouseholdInfo[]> {
  if (!supabase) return [];
  const { data: memberships, error: memErr } = await supabase
    .from('household_members')
    .select('household_id')
    .eq('user_id', userId)
    .limit(10);

  if (memErr || !memberships || memberships.length === 0) return [];
  const ids = memberships.map((m) => String(m.household_id));

  const { data: households, error: hhErr } = await supabase
    .from('households')
    .select('id, name, invite_code, currency_symbol, owner_user_id')
    .in('id', ids)
    .limit(10);

  if (hhErr || !households) return [];
  return households.map((h) => ({
    id: String(h.id),
    name: String(h.name ?? 'FamilyOS Home'),
    inviteCode: String(h.invite_code ?? ''),
    currencySymbol: String(h.currency_symbol ?? '$'),
    ownerUserId: String(h.owner_user_id ?? ''),
  }));
}

export async function createCloudHousehold(
  householdName: string,
  displayName: string
): Promise<{ household?: CloudHouseholdInfo; error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const safeName = cleanText(householdName, 80);
  const safeDisplay = cleanText(displayName, 60);
  if (!safeName) return { error: 'Please enter a household name.' };

  const { data, error } = await supabase.rpc('create_household_with_owner', {
    p_name: safeName,
    p_display_name: safeDisplay || 'Household Admin',
  });

  if (error || !data) {
    return { error: error?.message ?? 'Could not create household.' };
  }

  return {
    household: {
      id: String(data.id),
      name: String(data.name ?? safeName),
      inviteCode: String(data.invite_code ?? ''),
      currencySymbol: String(data.currency_symbol ?? '$'),
      ownerUserId: String(data.owner_user_id ?? ''),
    },
  };
}

export async function joinCloudHouseholdByCode(
  inviteCode: string,
  displayName: string,
  role = 'Member'
): Promise<{ household?: CloudHouseholdInfo; error?: string }> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const normalized = normalizeInviteCode(inviteCode);
  if (normalized.length < 4) {
    return { error: 'Enter the invite code from your Android app.' };
  }

  const { data, error } = await supabase.rpc('join_household_by_code', {
    p_invite_code: normalized,
    p_display_name: cleanText(displayName, 60) || 'Family Member',
    p_role: cleanText(role, 40) || 'Member',
  });

  if (error || !data) {
    return { error: error?.message ?? 'Invalid household invite code.' };
  }

  return {
    household: {
      id: String(data.id),
      name: String(data.name ?? 'FamilyOS Home'),
      inviteCode: String(data.invite_code ?? normalized),
      currencySymbol: String(data.currency_symbol ?? '$'),
      ownerUserId: String(data.owner_user_id ?? ''),
    },
  };
}

export async function verifyCloudSchema(): Promise<{
  result?: DeploymentVerification;
  error?: string;
}> {
  if (!supabase) return { error: 'Supabase is not configured.' };
  const { data, error } = await supabase.rpc('verify_familyos_deployment');
  if (error || !data) {
    return { error: error?.message ?? 'Unable to verify Supabase schema.' };
  }
  return { result: data as DeploymentVerification };
}

function mapRecipeCategory(raw: string): Recipe['category'] {
  const upper = raw.toUpperCase();
  if (upper.includes('BREAK')) return 'Breakfast';
  if (upper.includes('LUNCH')) return 'Lunch';
  if (upper.includes('QUICK')) return 'Quick & Easy';
  return 'Dinner';
}

function mapMealSlot(raw: string): PlannedMeal['slot'] {
  const upper = raw.toUpperCase();
  if (upper.includes('BREAK')) return 'Breakfast';
  if (upper.includes('LUNCH')) return 'Lunch';
  return 'Dinner';
}

function mapMealStatus(raw: string): PlannedMeal['status'] {
  const upper = raw.toUpperCase();
  if (upper.includes('SERV')) return 'Served';
  if (upper.includes('READ')) return 'Ready';
  if (upper.includes('PREP') || upper.includes('COOK')) return 'Preparing';
  return 'Not Started';
}

function mapInventoryLocation(raw: string): InventoryItem['location'] {
  const lower = raw.toLowerCase();
  if (lower.includes('freez')) return 'Freezer';
  if (lower.includes('frig') || lower.includes('fridge') || lower.includes('refrig')) return 'Refrigerator';
  return 'Pantry';
}

function mapAccountType(raw: string): FinanceAccount['type'] {
  const upper = raw.toUpperCase();
  if (upper.includes('EMERG')) return 'Emergency Fund';
  if (upper.includes('SAV')) return 'High-Yield Savings';
  if (upper.includes('CARD') || upper.includes('CREDIT')) return 'Credit Card';
  return 'Checking';
}

function mapJarType(raw: string): HomeBankJar['jarType'] {
  const upper = raw.toUpperCase();
  if (upper.includes('SAVE')) return 'Save';
  if (upper.includes('GIVE')) return 'Give';
  return 'Spend';
}

function mapMaintSystem(raw: string): MaintenanceTask['system'] {
  const upper = raw.toUpperCase();
  if (upper.includes('HVAC')) return 'HVAC';
  if (upper.includes('PLUMB')) return 'Plumbing';
  if (upper.includes('SAFE')) return 'Safety';
  if (upper.includes('ROOF') || upper.includes('GUTTER')) return 'Roof & Gutters';
  return 'Appliances';
}

function mapMaintStatus(raw: string): MaintenanceTask['status'] {
  const upper = raw.toUpperCase();
  if (upper.includes('COMP') || upper.includes('DONE')) return 'Completed';
  if (upper.includes('OVER')) return 'Overdue';
  if (upper.includes('SOON') || upper.includes('DUE')) return 'Due Soon';
  return 'Scheduled';
}

function mapDoseStatus(raw: string): HealthSchedule['todayStatus'] {
  const upper = raw.toUpperCase();
  if (upper === 'TAKEN') return 'Taken';
  if (upper === 'SKIPPED') return 'Skipped';
  return 'Pending';
}

export async function fetchHouseholdBundle(
  household: CloudHouseholdInfo,
  fallback: FamilyOSState
): Promise<FamilyOSState> {
  if (!supabase) return fallback;
  const hid = household.id;
  const todayKey = todayIsoKey();

  const [
    membersRes,
    recipesRes,
    mealsRes,
    groceriesRes,
    inventoryRes,
    choresRes,
    accountsRes,
    billsRes,
    jarsRes,
    schedulesRes,
    doseLogsRes,
    cabinetRes,
    calendarRes,
    maintenanceRes,
    notesRes,
    booksRes,
    goalsRes,
    peopleRes,
    chartersRes,
    preBirthRes,
  ] = await Promise.all([
    supabase.from('household_members').select('*').eq('household_id', hid).limit(20),
    supabase.from('recipes').select('*').eq('household_id', hid).limit(100),
    supabase.from('planned_meals').select('*').eq('household_id', hid).limit(60),
    supabase.from('groceries').select('*').eq('household_id', hid).limit(150),
    supabase.from('inventory_items').select('*').eq('household_id', hid).limit(150),
    supabase.from('chores').select('*').eq('household_id', hid).eq('is_deleted', false).limit(120),
    supabase.from('finance_accounts').select('*').eq('household_id', hid).limit(30),
    supabase.from('finance_recurring_bills').select('*').eq('household_id', hid).limit(60),
    supabase.from('home_bank_accounts').select('*').eq('household_id', hid).limit(40),
    supabase.from('health_schedules').select('*').eq('household_id', hid).eq('active', true).limit(60),
    supabase.from('health_dose_logs').select('*').eq('household_id', hid).eq('date_key', todayKey).limit(100),
    supabase.from('medicine_cabinet').select('*').eq('household_id', hid).limit(80),
    supabase.from('calendar_events').select('*').eq('household_id', hid).limit(80),
    supabase.from('maintenance_tasks').select('*').eq('household_id', hid).limit(80),
    supabase.from('household_notes').select('*').eq('household_id', hid).limit(80),
    supabase.from('library_books').select('*').eq('household_id', hid).limit(100),
    supabase.from('household_goals').select('*').eq('household_id', hid).limit(60),
    supabase.from('relationship_people').select('*').eq('household_id', hid).limit(100),
    supabase.from('role_charters').select('*').eq('household_id', hid).limit(30),
    supabase.from('pre_birth_checklist').select('*').eq('household_id', hid).limit(80),
  ]);

  const members: FamilyMember[] = (membersRes.data ?? []).map((row) => ({
    id: String(row.member_id ?? row.id),
    name: String(row.display_name ?? 'Member'),
    role: String(row.role ?? 'Member'),
    avatarColor: String(row.avatar_color_hex ?? '#364FC7'),
    allergies: [],
    dietaryNotes: [],
    points: Number((row.permissions_json as Record<string, unknown> | null)?.points ?? 0),
  }));

  const doseMap = new Map<string, HealthSchedule['todayStatus']>();
  for (const log of doseLogsRes.data ?? []) {
    doseMap.set(String(log.schedule_id), mapDoseStatus(String(log.status ?? 'PENDING')));
  }

  const recipes: Recipe[] = (recipesRes.data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ''),
    description: Array.isArray(row.tags_json) ? row.tags_json.join(' · ') : 'Synced family recipe',
    category: mapRecipeCategory(String(row.category ?? 'DINNER')),
    prepMinutes: Number(row.prep_minutes ?? 15),
    cookMinutes: 20,
    servings: Number(row.servings ?? 4),
    calories: 420,
    proteinGrams: 30,
    estimatedCostCents: 1400,
    imageUrl: typeof row.image_storage_path === 'string' && row.image_storage_path ? row.image_storage_path : undefined,
    isFavorite: Boolean(row.is_favorite),
    ingredients: Array.isArray(row.ingredients_json)
      ? row.ingredients_json.map((ing: unknown) =>
          typeof ing === 'string'
            ? { name: ing, quantity: 1, unit: 'item' }
            : {
                name: String((ing as Record<string, unknown>).name ?? 'Ingredient'),
                quantity: Number((ing as Record<string, unknown>).quantity ?? 1),
                unit: String((ing as Record<string, unknown>).unit ?? 'pcs'),
              }
        )
      : [],
    instructions: Array.isArray(row.instructions_json) ? row.instructions_json.map(String) : [],
  }));

  const plannedMeals: PlannedMeal[] = (mealsRes.data ?? []).map((row, idx) => ({
    id: String(row.id),
    dateOffset: idx,
    dateLabel: String(row.date_iso || 'Today'),
    slot: mapMealSlot(String(row.meal_slot ?? 'DINNER')),
    recipeId: String(row.recipe_id ?? '') || undefined,
    title: String(row.recipe_title ?? ''),
    servings: 4,
    cookName: String(row.assigned_member_name || 'Family'),
    servingTime: '18:30',
    status: mapMealStatus(String(row.prep_status ?? 'NOT_STARTED')),
  }));

  const groceries: GroceryItem[] = (groceriesRes.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Pantry'),
    quantity: Number(row.quantity ?? 1),
    unit: String(row.unit ?? 'pcs'),
    estimatedCostCents: 450,
    isPurchased: Boolean(row.is_purchased),
    assignedTo: 'Family',
    reason: (['Out of Stock', 'Low Stock', 'Meal Plan', 'Manual'].includes(String(row.restock_reason))
      ? String(row.restock_reason)
      : 'Manual') as GroceryItem['reason'],
    locationHint: String(row.storage_location ?? '') || undefined,
  }));

  const inventory: InventoryItem[] = (inventoryRes.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Pantry'),
    location: mapInventoryLocation(String(row.storage_location ?? 'Pantry')),
    subLocation: String(row.storage_location ?? 'Shelf'),
    quantity: Number(row.quantity ?? 1),
    unit: String(row.unit ?? 'pcs'),
    minStock: row.needs_restock ? Number(row.quantity ?? 1) + 1 : 1,
    daysUntilExpiry: 14,
  }));

  const chores: ChoreTask[] = (choresRes.data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ''),
    zone: String(row.zone ?? 'Home'),
    assignedTo: String(row.assigned_member_name || 'Family'),
    dueLabel: [row.due_date, row.due_time].filter(Boolean).join(' ') || 'Today',
    points: Number(row.points ?? 15),
    completed: String(row.status ?? '').toUpperCase() === 'COMPLETED',
  }));

  const accounts: FinanceAccount[] = (accountsRes.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    institution: String(row.institution_name ?? 'Bank'),
    type: mapAccountType(String(row.account_type ?? 'CHECKING')),
    balanceCents: Number(row.balance_cents ?? 0),
    apyPercent: Number(row.annual_yield_percent ?? 0) || undefined,
  }));

  const bills: RecurringBill[] = (billsRes.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    category: String(row.category ?? 'Utilities'),
    amountCents: Number(row.amount_cents ?? 0),
    dueDay: Number(row.due_day_of_month ?? 1),
    autoPay: Boolean(row.is_auto_pay),
    paidThisMonth: Boolean(row.paid_this_month),
  }));

  const homeBankJars: HomeBankJar[] = (jarsRes.data ?? []).map((row) => ({
    id: String(row.id),
    memberName: String(row.member_name || 'Member'),
    jarType: mapJarType(String(row.jar_type ?? 'SPEND')),
    balanceCents: Number(row.balance_cents ?? 0),
  }));

  const healthSchedules: HealthSchedule[] = (schedulesRes.data ?? []).map((row) => ({
    id: String(row.id),
    memberName: String(row.member_name || 'Family'),
    name: String(row.name ?? ''),
    kind: String(row.kind ?? '').toUpperCase().includes('MED') ? 'Medication' : 'Supplement',
    dosage: String(row.dosage ?? ''),
    purpose: String(row.purpose ?? 'Daily wellness'),
    reminderTimes: Array.isArray(row.reminder_times) ? row.reminder_times.map(String) : ['08:00'],
    todayStatus: doseMap.get(String(row.id)) ?? 'Pending',
  }));

  const medicineCabinet: MedicineCabinetItem[] = (cabinetRes.data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ''),
    activeIngredient: String(row.active_ingredient ?? ''),
    quantity: Number(row.quantity_on_hand ?? 0),
    unitLabel: String(row.unit_label ?? 'pcs'),
    lowStockThreshold: Number(row.low_stock_threshold ?? 2),
    expiryDate: String(row.expiry_date_iso || '2027-01'),
    storageLocation: String(row.storage_location || 'Medicine Cabinet'),
    safetyNote: String(row.age_safety_notes || 'Follow dosing instructions'),
  }));

  const calendarEvents: CalendarEvent[] = (calendarRes.data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ''),
    dateLabel: String(row.date_iso || 'Today'),
    startTime: String(row.time_label || '09:00'),
    endTime: '',
    category: 'Family',
    members: ['Family'],
    location: String(row.notes || 'Home'),
  }));

  const maintenanceTasks: MaintenanceTask[] = (maintenanceRes.data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ''),
    system: mapMaintSystem(String(row.system_category ?? 'HVAC')),
    scheduleType: 'Seasonal',
    dueLabel: String(row.due_date || 'Upcoming'),
    status: mapMaintStatus(String(row.status ?? 'PENDING')),
    assignedTo: String(row.assigned_member_name || 'Family'),
    estimatedCostCents: 0,
    notes: String(row.schedule_type || 'Routine maintenance'),
  }));

  const notes: HouseholdNote[] = (notesRes.data ?? []).map((row) => ({
    id: String(row.id),
    title: String(row.title ?? ''),
    body: String(row.body ?? ''),
    dueLabel: 'Shared note',
    author: 'Family',
    pinned: Boolean(row.is_pinned),
    completed: Boolean(row.is_completed),
  }));

  const books: LibraryBook[] = (booksRes.data ?? []).map((row) => {
    const cur = Number(row.pages_read ?? 0);
    const tot = Math.max(1, Number(row.total_pages ?? 100));
    return {
      id: String(row.id),
      title: String(row.title ?? ''),
      author: String(row.author ?? ''),
      category: 'Library',
      shelfLocation: 'Home Bookshelf',
      currentPage: cur,
      totalPages: tot,
      readerName: String(row.owner_name || 'Family'),
      status: cur >= tot ? 'Completed' : 'Reading',
      takeaway: 'Synced with Android Library',
    };
  });

  const growthGoals: GrowthGoal[] = (goalsRes.data ?? []).map((row) => ({
    id: String(row.id),
    memberName: String(row.owner_name || 'Family'),
    title: String(row.title ?? ''),
    pillar: 'Personal Growth',
    loggedMinutesThisWeek: Number(row.progress_percent ?? 0),
    targetMinutesPerWeek: 120,
    streakDays: 1,
    habitPrompt: 'Daily focus rhythm',
  }));

  const relationships: RelationshipPerson[] = (peopleRes.data ?? []).map((row) => ({
    id: String(row.id),
    fullName: String(row.name ?? ''),
    roleOrTitle: String(row.category ?? 'Family'),
    category: 'Extended Family',
    loveLanguage: 'Quality Time',
    birthdayLabel: 'Upcoming',
    checkInFrequency: 'Biweekly',
    daysSinceContact: 0,
    overdueCheckIn: false,
    giftIdeas: 'Personal note',
    giftBudgetCents: 5000,
    phone: String(row.phone ?? ''),
    notes: String(row.notes ?? ''),
  }));

  const roleCharters: RoleCharter[] = (chartersRes.data ?? []).map((row) => ({
    id: String(row.id),
    memberName: String(row.member_name || 'Member'),
    roles: Array.isArray(row.roles_json) ? row.roles_json.map(String) : ['Household Steward'],
    householdMission: String(row.household_mission ?? ''),
  }));

  const preBirthChecklist: PreBirthItem[] = (preBirthRes.data ?? []).map((row) => ({
    id: String(row.id),
    phase: String(row.phase ?? 'Planning'),
    title: String(row.title ?? ''),
    dueTarget: String(row.due_target || 'Upcoming'),
    completed: Boolean(row.completed),
  }));

  const finalMembers = members.length > 0 ? members : fallback.members;

  return {
    householdName: household.name,
    currencySymbol: household.currencySymbol,
    activeMemberId: finalMembers[0]?.id ?? fallback.activeMemberId,
    members: finalMembers,
    recipes,
    plannedMeals,
    groceries,
    inventory,
    chores,
    accounts,
    bills,
    homeBankJars,
    healthSchedules,
    medicineCabinet,
    healthComplaints: fallback.healthComplaints,
    calendarEvents,
    maintenanceTasks,
    notes,
    books,
    growthGoals,
    relationships,
    roleCharters,
    coreValues: fallback.coreValues,
    preBirthChecklist,
  };
}

const REALTIME_TABLES = [
  'households',
  'household_members',
  'recipes',
  'planned_meals',
  'groceries',
  'inventory_items',
  'chores',
  'finance_accounts',
  'finance_recurring_bills',
  'home_bank_accounts',
  'health_schedules',
  'health_dose_logs',
  'medicine_cabinet',
  'calendar_events',
  'maintenance_tasks',
  'household_notes',
  'library_books',
  'household_goals',
  'relationship_people',
  'role_charters',
  'pre_birth_checklist',
] as const;

export function subscribeHouseholdRealtime(
  householdId: string,
  onTableEvent: () => void,
  onStatusChange?: (status: string) => void
): () => void {
  const client = supabase;
  if (!client) return () => {};

  let timer: ReturnType<typeof setTimeout> | null = null;
  const triggerDebounced = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => onTableEvent(), 250);
  };

  let channel: RealtimeChannel = client.channel(`familyos-household-${householdId}`);
  for (const table of REALTIME_TABLES) {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter: table === 'households' ? `id=eq.${householdId}` : `household_id=eq.${householdId}`,
      },
      triggerDebounced
    );
  }

  channel.subscribe((status) => {
    onStatusChange?.(status);
  });

  return () => {
    if (timer) clearTimeout(timer);
    void client.removeChannel(channel);
  };
}

export async function upsertGroceryCloud(householdId: string, item: GroceryItem): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('groceries').upsert({
    id: item.id,
    household_id: householdId,
    name: cleanText(item.name, 120),
    category: cleanText(item.category, 60),
    quantity: item.quantity,
    unit: cleanText(item.unit, 24),
    is_purchased: item.isPurchased,
    storage_location: cleanText(item.locationHint ?? '', 80),
    restock_reason: cleanText(item.reason, 40),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function deleteGroceryCloud(householdId: string, id: string): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase
    .from('groceries')
    .delete()
    .eq('household_id', householdId)
    .eq('id', id);
  return error ? error.message : null;
}

export async function upsertInventoryCloud(householdId: string, item: InventoryItem): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('inventory_items').upsert({
    id: item.id,
    household_id: householdId,
    name: cleanText(item.name, 120),
    category: cleanText(item.category, 60),
    quantity: item.quantity,
    unit: cleanText(item.unit, 24),
    storage_location: cleanText(`${item.location} · ${item.subLocation}`, 100),
    needs_restock: item.quantity <= item.minStock,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertPlannedMealCloud(householdId: string, meal: PlannedMeal): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('planned_meals').upsert({
    id: meal.id,
    household_id: householdId,
    date_iso: cleanText(meal.dateLabel, 40),
    meal_slot: meal.slot.toUpperCase(),
    recipe_id: meal.recipeId ?? '',
    recipe_title: cleanText(meal.title, 160),
    prep_status: meal.status.toUpperCase().replace(/\s+/g, '_'),
    assigned_member_name: cleanText(meal.cookName, 60),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertRecipeCloud(householdId: string, recipe: Recipe): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('recipes').upsert({
    id: recipe.id,
    household_id: householdId,
    title: cleanText(recipe.title, 160),
    category: recipe.category.toUpperCase(),
    prep_minutes: recipe.prepMinutes,
    servings: recipe.servings,
    image_storage_path: recipe.imageUrl ?? '',
    ingredients_json: recipe.ingredients,
    instructions_json: recipe.instructions,
    tags_json: [recipe.description],
    is_favorite: recipe.isFavorite,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertChoreCloud(householdId: string, chore: ChoreTask): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('chores').upsert({
    id: chore.id,
    household_id: householdId,
    title: cleanText(chore.title, 160),
    zone: cleanText(chore.zone, 40),
    assigned_member_name: cleanText(chore.assignedTo, 60),
    due_date: cleanText(chore.dueLabel, 40),
    points: chore.points,
    status: chore.completed ? 'COMPLETED' : 'PENDING',
    is_deleted: false,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertBillCloud(householdId: string, bill: RecurringBill): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('finance_recurring_bills').upsert({
    id: bill.id,
    household_id: householdId,
    name: cleanText(bill.name, 120),
    category: cleanText(bill.category, 60),
    amount_cents: bill.amountCents,
    due_day_of_month: bill.dueDay,
    paid_this_month: bill.paidThisMonth,
    is_auto_pay: bill.autoPay,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertHomeBankJarCloud(householdId: string, jar: HomeBankJar): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('home_bank_accounts').upsert({
    id: jar.id,
    household_id: householdId,
    member_name: cleanText(jar.memberName, 60),
    jar_type: jar.jarType.toUpperCase(),
    balance_cents: jar.balanceCents,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertHealthScheduleCloud(
  householdId: string,
  schedule: HealthSchedule
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('health_schedules').upsert({
    id: schedule.id,
    household_id: householdId,
    member_name: cleanText(schedule.memberName, 60),
    name: cleanText(schedule.name, 120),
    kind: schedule.kind.toUpperCase(),
    dosage: cleanText(schedule.dosage, 80),
    purpose: cleanText(schedule.purpose, 120),
    reminder_times: schedule.reminderTimes,
    active: true,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertHealthDoseLogCloud(
  householdId: string,
  schedule: HealthSchedule,
  status: HealthSchedule['todayStatus']
): Promise<string | null> {
  if (!supabase) return null;
  const dateKey = todayIsoKey();
  const { error } = await supabase.from('health_dose_logs').upsert({
    id: `${schedule.id}_${dateKey}`,
    household_id: householdId,
    schedule_id: schedule.id,
    member_name: cleanText(schedule.memberName, 60),
    medication_name: cleanText(schedule.name, 120),
    date_key: dateKey,
    scheduled_time: schedule.reminderTimes[0] ?? '08:00',
    status: status.toUpperCase(),
    logged_at_millis: Date.now(),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertMedicineCabinetCloud(
  householdId: string,
  item: MedicineCabinetItem
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('medicine_cabinet').upsert({
    id: item.id,
    household_id: householdId,
    name: cleanText(item.name, 120),
    active_ingredient: cleanText(item.activeIngredient, 100),
    quantity_on_hand: item.quantity,
    unit_label: cleanText(item.unitLabel, 30),
    low_stock_threshold: item.lowStockThreshold,
    expiry_date_iso: cleanText(item.expiryDate, 30),
    storage_location: cleanText(item.storageLocation, 80),
    age_safety_notes: cleanText(item.safetyNote, 160),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertCalendarEventCloud(
  householdId: string,
  event: CalendarEvent
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('calendar_events').upsert({
    id: event.id,
    household_id: householdId,
    title: cleanText(event.title, 160),
    date_iso: cleanText(event.dateLabel, 40),
    time_label: cleanText(event.endTime ? `${event.startTime}-${event.endTime}` : event.startTime, 40),
    category: event.category.toUpperCase(),
    notes: cleanText(event.location, 140),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertMaintenanceTaskCloud(
  householdId: string,
  task: MaintenanceTask
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('maintenance_tasks').upsert({
    id: task.id,
    household_id: householdId,
    title: cleanText(task.title, 160),
    system_category: task.system.toUpperCase(),
    assigned_member_name: cleanText(task.assignedTo, 60),
    due_date: cleanText(task.dueLabel, 40),
    schedule_type: task.scheduleType.toUpperCase(),
    status: task.status.toUpperCase().replace(/\s+/g, '_'),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertNoteCloud(householdId: string, note: HouseholdNote): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('household_notes').upsert({
    id: note.id,
    household_id: householdId,
    title: cleanText(note.title, 160),
    body: cleanText(note.body, 500),
    is_completed: note.completed,
    is_pinned: note.pinned,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertBookCloud(householdId: string, book: LibraryBook): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('library_books').upsert({
    id: book.id,
    household_id: householdId,
    title: cleanText(book.title, 160),
    author: cleanText(book.author, 100),
    owner_name: cleanText(book.readerName, 60),
    pages_read: book.currentPage,
    total_pages: book.totalPages,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertGrowthGoalCloud(householdId: string, goal: GrowthGoal): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('household_goals').upsert({
    id: goal.id,
    household_id: householdId,
    title: cleanText(goal.title, 160),
    owner_name: cleanText(goal.memberName, 60),
    progress_percent: goal.loggedMinutesThisWeek,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertRelationshipCloud(
  householdId: string,
  person: RelationshipPerson
): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('relationship_people').upsert({
    id: person.id,
    household_id: householdId,
    name: cleanText(person.fullName, 120),
    category: cleanText(person.roleOrTitle, 60),
    phone: cleanText(person.phone, 40),
    notes: cleanText(person.notes, 300),
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function upsertPreBirthCloud(householdId: string, item: PreBirthItem): Promise<string | null> {
  if (!supabase) return null;
  const { error } = await supabase.from('pre_birth_checklist').upsert({
    id: item.id,
    household_id: householdId,
    phase: cleanText(item.phase, 60),
    title: cleanText(item.title, 160),
    due_target: cleanText(item.dueTarget, 60),
    completed: item.completed,
    updated_at: new Date().toISOString(),
  });
  return error ? error.message : null;
}

export async function seedStarterDataToCloud(
  householdId: string,
  seed: FamilyOSState
): Promise<string | null> {
  if (!supabase) return null;
  const results = await Promise.all([
    ...seed.recipes.map((r) => upsertRecipeCloud(householdId, r)),
    ...seed.plannedMeals.map((m) => upsertPlannedMealCloud(householdId, m)),
    ...seed.groceries.map((g) => upsertGroceryCloud(householdId, g)),
    ...seed.inventory.map((i) => upsertInventoryCloud(householdId, i)),
    ...seed.chores.map((c) => upsertChoreCloud(householdId, c)),
    ...seed.bills.map((b) => upsertBillCloud(householdId, b)),
    ...seed.homeBankJars.map((j) => upsertHomeBankJarCloud(householdId, j)),
    ...seed.healthSchedules.map((h) => upsertHealthScheduleCloud(householdId, h)),
    ...seed.medicineCabinet.map((m) => upsertMedicineCabinetCloud(householdId, m)),
    ...seed.calendarEvents.map((e) => upsertCalendarEventCloud(householdId, e)),
    ...seed.maintenanceTasks.map((t) => upsertMaintenanceTaskCloud(householdId, t)),
    ...seed.notes.map((n) => upsertNoteCloud(householdId, n)),
    ...seed.books.map((b) => upsertBookCloud(householdId, b)),
    ...seed.growthGoals.map((g) => upsertGrowthGoalCloud(householdId, g)),
    ...seed.relationships.map((p) => upsertRelationshipCloud(householdId, p)),
    ...seed.preBirthChecklist.map((p) => upsertPreBirthCloud(householdId, p)),
  ]);
  return results.find((err) => err !== null) ?? null;
}
