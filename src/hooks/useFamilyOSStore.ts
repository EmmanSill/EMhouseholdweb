import { useCallback, useEffect, useRef, useState } from 'react';
import { initialFamilyOSState } from '../data/seedData';
import {
  isSupabaseConfigured,
  signInWithGoogleOAuth,
  signOutSupabase,
  supabase,
} from '../lib/supabaseClient';
import {
  createCloudHousehold,
  deleteGroceryCloud,
  fetchHouseholdBundle,
  fetchUserHouseholds,
  joinCloudHouseholdByCode,
  seedStarterDataToCloud,
  subscribeHouseholdRealtime,
  upsertBillCloud,
  upsertBookCloud,
  upsertCalendarEventCloud,
  upsertChoreCloud,
  upsertGroceryCloud,
  upsertGrowthGoalCloud,
  upsertHealthDoseLogCloud,
  upsertHealthScheduleCloud,
  upsertHomeBankJarCloud,
  upsertInventoryCloud,
  upsertMaintenanceTaskCloud,
  upsertMedicineCabinetCloud,
  upsertNoteCloud,
  upsertPlannedMealCloud,
  upsertPreBirthCloud,
  upsertRecipeCloud,
  upsertRelationshipCloud,
  verifyCloudSchema,
  type CloudHouseholdInfo,
  type DeploymentVerification,
} from '../lib/supabaseSync';
import type {
  CalendarEvent,
  ChoreTask,
  FamilyOSState,
  GroceryItem,
  HealthSchedule,
  HouseholdNote,
  MoodTheme,
  PlannedMeal,
  Recipe,
  RecurringBill,
} from '../types/familyos';

const STORAGE_KEY = 'familyos_web_workspace_v1';
const THEME_KEY = 'familyos_web_theme_v1';
const ACTIVE_HOUSEHOLD_KEY = 'familyos_active_household_id_v1';

interface ThemePrefs {
  dark: boolean;
  mood: MoodTheme;
}

export interface CloudSyncState {
  isConfigured: boolean;
  userId: string | null;
  userEmail: string | null;
  userName: string | null;
  households: CloudHouseholdInfo[];
  activeHousehold: CloudHouseholdInfo | null;
  syncBusy: boolean;
  realtimeConnected: boolean;
  lastError: string | null;
  verification: DeploymentVerification | null;
}

function loadInitialState(): FamilyOSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialFamilyOSState;
    const parsed = JSON.parse(raw) as Partial<FamilyOSState>;
    return {
      ...initialFamilyOSState,
      ...parsed,
    };
  } catch {
    return initialFamilyOSState;
  }
}

function loadThemePrefs(): ThemePrefs {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (!raw) return { dark: false, mood: 'indigo' };
    const parsed = JSON.parse(raw) as Partial<ThemePrefs>;
    return {
      dark: Boolean(parsed.dark),
      mood: parsed.mood === 'sanctuary' ? 'sanctuary' : 'indigo',
    };
  } catch {
    return { dark: false, mood: 'indigo' };
  }
}

export function formatCurrency(cents: number, symbol = '$'): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100).toLocaleString('en-US');
  const rem = String(abs % 100).padStart(2, '0');
  return `${negative ? '-' : ''}${symbol}${dollars}.${rem}`;
}

export function useFamilyOSStore() {
  const [state, setState] = useState<FamilyOSState>(loadInitialState);
  const [theme, setTheme] = useState<ThemePrefs>(loadThemePrefs);
  const [cloud, setCloud] = useState<CloudSyncState>({
    isConfigured: isSupabaseConfigured,
    userId: null,
    userEmail: null,
    userName: null,
    households: [],
    activeHousehold: null,
    syncBusy: false,
    realtimeConnected: false,
    lastError: null,
    verification: null,
  });

  const activeHouseholdRef = useRef<CloudHouseholdInfo | null>(null);
  activeHouseholdRef.current = cloud.activeHousehold;

  const hydrateHousehold = useCallback(async (household: CloudHouseholdInfo) => {
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    try {
      const next = await fetchHouseholdBundle(household, initialFamilyOSState);
      setState(next);
      try {
        localStorage.setItem(ACTIVE_HOUSEHOLD_KEY, household.id);
      } catch {
        // Ignore storage errors
      }
      setCloud((prev) => ({ ...prev, activeHousehold: household, syncBusy: false }));
    } catch {
      setCloud((prev) => ({
        ...prev,
        syncBusy: false,
        lastError: 'Could not load household data from Supabase. Check your network and try again.',
      }));
    }
  }, []);

  const loadUserContext = useCallback(
    async (userId: string, email: string | null, name: string | null) => {
      setCloud((prev) => ({
        ...prev,
        userId,
        userEmail: email,
        userName: name,
        syncBusy: true,
        lastError: null,
      }));
      const list = await fetchUserHouseholds(userId);
      let savedId: string | null = null;
      try {
        savedId = localStorage.getItem(ACTIVE_HOUSEHOLD_KEY);
      } catch {
        savedId = null;
      }
      const chosen = list.find((h) => h.id === savedId) ?? list[0] ?? null;
      setCloud((prev) => ({
        ...prev,
        households: list,
        activeHousehold: chosen,
        syncBusy: false,
      }));
      if (chosen) {
        await hydrateHousehold(chosen);
      }
    },
    [hydrateHousehold]
  );

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const user = data.session?.user;
      if (user) {
        const displayName =
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined) ??
          user.email?.split('@')[0] ??
          'Family Member';
        void loadUserContext(user.id, user.email ?? null, displayName);
      }
    });

    const { data: authSub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const user = session?.user;
      if (user) {
        const displayName =
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined) ??
          user.email?.split('@')[0] ??
          'Family Member';
        void loadUserContext(user.id, user.email ?? null, displayName);
      } else {
        setCloud((prev) => ({
          ...prev,
          userId: null,
          userEmail: null,
          userName: null,
          households: [],
          activeHousehold: null,
          realtimeConnected: false,
        }));
      }
    });

    return () => {
      mounted = false;
      authSub.subscription.unsubscribe();
    };
  }, [loadUserContext]);

  useEffect(() => {
    const active = cloud.activeHousehold;
    if (!active) return;

    const unsubscribe = subscribeHouseholdRealtime(
      active.id,
      () => {
        if (activeHouseholdRef.current?.id === active.id) {
          void fetchHouseholdBundle(active, initialFamilyOSState).then((fresh) => {
            setState(fresh);
          });
        }
      },
      (status) => {
        setCloud((prev) => ({
          ...prev,
          realtimeConnected: status === 'SUBSCRIBED',
        }));
      }
    );

    return unsubscribe;
  }, [cloud.activeHousehold]);

  useEffect(() => {
    if (cloud.activeHousehold) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in ephemeral preview environments
    }
  }, [state, cloud.activeHousehold]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme.dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const runCloudWrite = (task: (householdId: string) => Promise<string | null>) => {
    const hid = activeHouseholdRef.current?.id;
    if (!hid) return;
    void task(hid).then((err) => {
      if (err) {
        setCloud((prev) => ({
          ...prev,
          lastError: `Cloud sync failed: ${err}`,
        }));
      }
    });
  };

  const clearCloudError = () => setCloud((prev) => ({ ...prev, lastError: null }));

  const signInGoogle = async () => {
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    const { error } = await signInWithGoogleOAuth();
    if (error) {
      setCloud((prev) => ({ ...prev, syncBusy: false, lastError: error }));
    }
  };

  const signOut = async () => {
    await signOutSupabase();
    setState(loadInitialState());
  };

  const joinHouseholdByCode = async (
    inviteCode: string,
    displayName: string,
    role: string
  ): Promise<boolean> => {
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    const { household, error } = await joinCloudHouseholdByCode(inviteCode, displayName, role);
    if (error || !household) {
      setCloud((prev) => ({
        ...prev,
        syncBusy: false,
        lastError: error ?? 'Could not join household.',
      }));
      return false;
    }
    setCloud((prev) => ({
      ...prev,
      households: prev.households.some((h) => h.id === household.id)
        ? prev.households
        : [household, ...prev.households],
      activeHousehold: household,
      syncBusy: false,
    }));
    await hydrateHousehold(household);
    return true;
  };

  const createHousehold = async (householdName: string, displayName: string): Promise<boolean> => {
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    const { household, error } = await createCloudHousehold(householdName, displayName);
    if (error || !household) {
      setCloud((prev) => ({
        ...prev,
        syncBusy: false,
        lastError: error ?? 'Could not create household.',
      }));
      return false;
    }
    setCloud((prev) => ({
      ...prev,
      households: [household, ...prev.households],
      activeHousehold: household,
      syncBusy: false,
    }));
    await hydrateHousehold(household);
    return true;
  };

  const selectHousehold = async (householdId: string) => {
    const found = cloud.households.find((h) => h.id === householdId);
    if (found) {
      await hydrateHousehold(found);
    }
  };

  const refreshFromCloud = async () => {
    if (cloud.activeHousehold) {
      await hydrateHousehold(cloud.activeHousehold);
    }
  };

  const seedCurrentHousehold = async () => {
    if (!cloud.activeHousehold) return;
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    const err = await seedStarterDataToCloud(cloud.activeHousehold.id, initialFamilyOSState);
    if (err) {
      setCloud((prev) => ({ ...prev, syncBusy: false, lastError: err }));
      return;
    }
    await hydrateHousehold(cloud.activeHousehold);
  };

  const verifySchema = async () => {
    setCloud((prev) => ({ ...prev, syncBusy: true, lastError: null }));
    const { result, error } = await verifyCloudSchema();
    setCloud((prev) => ({
      ...prev,
      syncBusy: false,
      verification: result ?? null,
      lastError: error ?? null,
    }));
  };

  const toggleDarkMode = () => setTheme((prev) => ({ ...prev, dark: !prev.dark }));
  const setMoodTheme = (mood: MoodTheme) => setTheme((prev) => ({ ...prev, mood }));

  const setActiveMember = (memberId: string) =>
    setState((prev) => ({ ...prev, activeMemberId: memberId }));

  const toggleGrocery = (id: string) => {
    let updated: GroceryItem | null = null;
    setState((prev) => ({
      ...prev,
      groceries: prev.groceries.map((item) => {
        if (item.id !== id) return item;
        updated = { ...item, isPurchased: !item.isPurchased };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertGroceryCloud(hid, updated!));
  };

  const addGrocery = (input: Omit<GroceryItem, 'id' | 'isPurchased'>) => {
    const created: GroceryItem = {
      ...input,
      id: `groc_${Date.now()}`,
      isPurchased: false,
    };
    setState((prev) => ({
      ...prev,
      groceries: [created, ...prev.groceries],
    }));
    runCloudWrite((hid) => upsertGroceryCloud(hid, created));
  };

  const removeGrocery = (id: string) => {
    setState((prev) => ({
      ...prev,
      groceries: prev.groceries.filter((g) => g.id !== id),
    }));
    runCloudWrite((hid) => deleteGroceryCloud(hid, id));
  };

  const adjustInventory = (id: string, delta: number) => {
    let updated: FamilyOSState['inventory'][number] | null = null;
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) => {
        if (item.id !== id) return item;
        updated = {
          ...item,
          quantity: Math.max(0, Number((item.quantity + delta).toFixed(2))),
        };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertInventoryCloud(hid, updated!));
  };

  const cycleMealStatus = (id: string) => {
    const order: PlannedMeal['status'][] = ['Not Started', 'Preparing', 'Ready', 'Served'];
    let updated: PlannedMeal | null = null;
    setState((prev) => ({
      ...prev,
      plannedMeals: prev.plannedMeals.map((meal) => {
        if (meal.id !== id) return meal;
        const nextIdx = (order.indexOf(meal.status) + 1) % order.length;
        updated = { ...meal, status: order[nextIdx] };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertPlannedMealCloud(hid, updated!));
  };

  const toggleRecipeFavorite = (id: string) => {
    let updated: Recipe | null = null;
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) => {
        if (r.id !== id) return r;
        updated = { ...r, isFavorite: !r.isFavorite };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertRecipeCloud(hid, updated!));
  };

  const addRecipe = (recipe: Omit<Recipe, 'id'>) => {
    const created: Recipe = { ...recipe, id: `rec_${Date.now()}` };
    setState((prev) => ({
      ...prev,
      recipes: [created, ...prev.recipes],
    }));
    runCloudWrite((hid) => upsertRecipeCloud(hid, created));
  };

  const toggleChore = (id: string) => {
    let updatedChore: ChoreTask | null = null;
    setState((prev) => {
      const target = prev.chores.find((c) => c.id === id);
      if (!target) return prev;
      const nowCompleted = !target.completed;
      updatedChore = { ...target, completed: nowCompleted };
      return {
        ...prev,
        chores: prev.chores.map((c) => (c.id === id ? updatedChore! : c)),
        members: prev.members.map((m) =>
          m.name === target.assignedTo
            ? { ...m, points: Math.max(0, m.points + (nowCompleted ? target.points : -target.points)) }
            : m
        ),
      };
    });
    if (updatedChore) runCloudWrite((hid) => upsertChoreCloud(hid, updatedChore!));
  };

  const addChore = (chore: Omit<ChoreTask, 'id' | 'completed'>) => {
    const created: ChoreTask = { ...chore, id: `ch_${Date.now()}`, completed: false };
    setState((prev) => ({
      ...prev,
      chores: [created, ...prev.chores],
    }));
    runCloudWrite((hid) => upsertChoreCloud(hid, created));
  };

  const toggleBillPaid = (id: string) => {
    let updated: RecurringBill | null = null;
    setState((prev) => ({
      ...prev,
      bills: prev.bills.map((b) => {
        if (b.id !== id) return b;
        updated = { ...b, paidThisMonth: !b.paidThisMonth };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertBillCloud(hid, updated!));
  };

  const addBill = (bill: Omit<RecurringBill, 'id' | 'paidThisMonth'>) => {
    const created: RecurringBill = { ...bill, id: `bill_${Date.now()}`, paidThisMonth: false };
    setState((prev) => ({
      ...prev,
      bills: [created, ...prev.bills],
    }));
    runCloudWrite((hid) => upsertBillCloud(hid, created));
  };

  const adjustHomeBankJar = (id: string, deltaCents: number) => {
    let updated: FamilyOSState['homeBankJars'][number] | null = null;
    setState((prev) => ({
      ...prev,
      homeBankJars: prev.homeBankJars.map((j) => {
        if (j.id !== id) return j;
        updated = { ...j, balanceCents: Math.max(0, j.balanceCents + deltaCents) };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertHomeBankJarCloud(hid, updated!));
  };

  const logHealthDose = (id: string, status: HealthSchedule['todayStatus']) => {
    let updated: HealthSchedule | null = null;
    setState((prev) => ({
      ...prev,
      healthSchedules: prev.healthSchedules.map((s) => {
        if (s.id !== id) return s;
        updated = { ...s, todayStatus: status };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertHealthDoseLogCloud(hid, updated!, status));
  };

  const addHealthSchedule = (schedule: Omit<HealthSchedule, 'id' | 'todayStatus'>) => {
    const created: HealthSchedule = { ...schedule, id: `hs_${Date.now()}`, todayStatus: 'Pending' };
    setState((prev) => ({
      ...prev,
      healthSchedules: [created, ...prev.healthSchedules],
    }));
    runCloudWrite((hid) => upsertHealthScheduleCloud(hid, created));
  };

  const adjustCabinetItem = (id: string, delta: number) => {
    let updated: FamilyOSState['medicineCabinet'][number] | null = null;
    setState((prev) => ({
      ...prev,
      medicineCabinet: prev.medicineCabinet.map((item) => {
        if (item.id !== id) return item;
        updated = { ...item, quantity: Math.max(0, item.quantity + delta) };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertMedicineCabinetCloud(hid, updated!));
  };

  const addCalendarEvent = (event: Omit<CalendarEvent, 'id'>) => {
    const created: CalendarEvent = { ...event, id: `cal_${Date.now()}` };
    setState((prev) => ({
      ...prev,
      calendarEvents: [created, ...prev.calendarEvents],
    }));
    runCloudWrite((hid) => upsertCalendarEventCloud(hid, created));
  };

  const toggleMaintenanceComplete = (id: string) => {
    let updated: FamilyOSState['maintenanceTasks'][number] | null = null;
    setState((prev) => ({
      ...prev,
      maintenanceTasks: prev.maintenanceTasks.map((t) => {
        if (t.id !== id) return t;
        updated = { ...t, status: t.status === 'Completed' ? 'Scheduled' : 'Completed' };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertMaintenanceTaskCloud(hid, updated!));
  };

  const toggleNoteComplete = (id: string) => {
    let updated: HouseholdNote | null = null;
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) => {
        if (n.id !== id) return n;
        updated = { ...n, completed: !n.completed };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertNoteCloud(hid, updated!));
  };

  const addNote = (note: Omit<HouseholdNote, 'id' | 'completed'>) => {
    const created: HouseholdNote = { ...note, id: `note_${Date.now()}`, completed: false };
    setState((prev) => ({
      ...prev,
      notes: [created, ...prev.notes],
    }));
    runCloudWrite((hid) => upsertNoteCloud(hid, created));
  };

  const advanceBookPages = (id: string, deltaPages: number) => {
    let updated: FamilyOSState['books'][number] | null = null;
    setState((prev) => ({
      ...prev,
      books: prev.books.map((book) => {
        if (book.id !== id) return book;
        const nextPage = Math.min(book.totalPages, Math.max(0, book.currentPage + deltaPages));
        updated = {
          ...book,
          currentPage: nextPage,
          status: nextPage >= book.totalPages ? 'Completed' : 'Reading',
        };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertBookCloud(hid, updated!));
  };

  const logGoalMinutes = (id: string, minutes: number) => {
    let updated: FamilyOSState['growthGoals'][number] | null = null;
    setState((prev) => ({
      ...prev,
      growthGoals: prev.growthGoals.map((goal) => {
        if (goal.id !== id) return goal;
        updated = {
          ...goal,
          loggedMinutesThisWeek: goal.loggedMinutesThisWeek + minutes,
          streakDays: goal.streakDays + 1,
        };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertGrowthGoalCloud(hid, updated!));
  };

  const logRelationshipCheckIn = (id: string) => {
    let updated: FamilyOSState['relationships'][number] | null = null;
    setState((prev) => ({
      ...prev,
      relationships: prev.relationships.map((person) => {
        if (person.id !== id) return person;
        updated = { ...person, daysSinceContact: 0, overdueCheckIn: false };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertRelationshipCloud(hid, updated!));
  };

  const togglePreBirthItem = (id: string) => {
    let updated: FamilyOSState['preBirthChecklist'][number] | null = null;
    setState((prev) => ({
      ...prev,
      preBirthChecklist: prev.preBirthChecklist.map((item) => {
        if (item.id !== id) return item;
        updated = { ...item, completed: !item.completed };
        return updated;
      }),
    }));
    if (updated) runCloudWrite((hid) => upsertPreBirthCloud(hid, updated!));
  };

  const exportMasterCsv = () => {
    const rows: string[][] = [
      ['Section', 'Title', 'Owner / Member', 'Status / Value', 'Notes'],
      ...state.groceries.map((g) => [
        'Shopping',
        g.name,
        g.assignedTo,
        g.isPurchased ? 'Purchased' : `${g.quantity} ${g.unit} needed`,
        g.reason,
      ]),
      ...state.chores.map((c) => [
        'Chores',
        c.title,
        c.assignedTo,
        c.completed ? 'Completed' : `Open (${c.points} pts)`,
        `${c.zone} · ${c.dueLabel}`,
      ]),
      ...state.bills.map((b) => [
        'Bills',
        b.name,
        b.category,
        `${formatCurrency(b.amountCents, state.currencySymbol)} (${b.paidThisMonth ? 'Paid' : 'Due'})`,
        `Due day ${b.dueDay}`,
      ]),
      ...state.healthSchedules.map((h) => [
        'Health',
        h.name,
        h.memberName,
        h.todayStatus,
        `${h.dosage} · ${h.reminderTimes.join(', ')}`,
      ]),
      ...state.maintenanceTasks.map((m) => [
        'Maintenance',
        m.title,
        m.assignedTo,
        m.status,
        `${m.system} · ${m.dueLabel}`,
      ]),
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const csv = rows.map((r) => r.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'FamilyOS_Household_Summary.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const resetDemoData = () => {
    setState(initialFamilyOSState);
  };

  return {
    state,
    theme,
    cloud,
    clearCloudError,
    signInGoogle,
    signOut,
    joinHouseholdByCode,
    createHousehold,
    selectHousehold,
    refreshFromCloud,
    seedCurrentHousehold,
    verifySchema,
    toggleDarkMode,
    setMoodTheme,
    setActiveMember,
    toggleGrocery,
    addGrocery,
    removeGrocery,
    adjustInventory,
    cycleMealStatus,
    toggleRecipeFavorite,
    addRecipe,
    toggleChore,
    addChore,
    toggleBillPaid,
    addBill,
    adjustHomeBankJar,
    logHealthDose,
    addHealthSchedule,
    adjustCabinetItem,
    addCalendarEvent,
    toggleMaintenanceComplete,
    toggleNoteComplete,
    addNote,
    advanceBookPages,
    logGoalMinutes,
    logRelationshipCheckIn,
    togglePreBirthItem,
    exportMasterCsv,
    resetDemoData,
  };
}
