import { useCallback, useEffect, useState } from 'react';
import { Menu, Search, Smartphone } from 'lucide-react';
import { CalendarMaintenanceHub } from './components/CalendarMaintenanceHub';
import { ChoresHub } from './components/ChoresHub';
import { DashboardHub } from './components/DashboardHub';
import { FinanceHub } from './components/FinanceHub';
import { HealthHub } from './components/HealthHub';
import { HouseholdConnectModal } from './components/HouseholdConnectModal';
import { KitchenHub } from './components/KitchenHub';
import { LibraryHub } from './components/LibraryHub';
import { OfflineIndicator } from './components/PWAInstallButton';
import { RelationshipsHub, RolesHub } from './components/RelationshipsRolesHub';
import { Sidebar } from './components/Sidebar';
import { useFamilyOSStore } from './hooks/useFamilyOSStore';
import {
  cleanAppUrlAfterRouting,
  clearPendingInviteCode,
  extractInviteCodeFromLocation,
  persistPendingInviteCode,
  readPendingInviteCode,
} from './lib/supabaseClient';
import type { HubId } from './types/familyos';

const HUB_TITLES: Record<HubId, string> = {
  dashboard: 'Household Dashboard',
  kitchen: 'Kitchen & Meals',
  chores: 'Tasks & Chores',
  finance: 'Finance & Home Bank',
  health: 'Health & Medicine',
  calendar: 'Calendar & Maintenance',
  library: 'Library & Growth',
  relationships: 'Relationships',
  roles: 'Roles & Parenting',
};

export function App() {
  const store = useFamilyOSStore();
  const [activeHub, setActiveHub] = useState<HubId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);

  const { state, theme, cloud } = store;

  useEffect(() => {
    const urlCode = extractInviteCodeFromLocation();
    if (urlCode) {
      persistPendingInviteCode(urlCode);
      setPendingInviteCode(urlCode);
      setConnectModalOpen(true);
      cleanAppUrlAfterRouting();
      return;
    }

    const storedCode = readPendingInviteCode();
    if (storedCode) {
      setPendingInviteCode(storedCode);
      setConnectModalOpen(true);
    }

    if (window.location.pathname === '/auth/callback') {
      // Allow Supabase PKCE session exchange to process, then clean URL
      const timer = setTimeout(() => cleanAppUrlAfterRouting(), 400);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleClearInvite = useCallback(() => {
    clearPendingInviteCode();
    setPendingInviteCode(null);
  }, []);

  const handleReconnect = useCallback(() => {
    void store.refreshFromCloud();
  }, [store]);

  const counts = {
    shoppingNeeded: state.groceries.filter((g) => !g.isPurchased).length,
    openChores: state.chores.filter((c) => !c.completed).length,
    unpaidBills: state.bills.filter((b) => !b.paidThisMonth).length,
    pendingMeds: state.healthSchedules.filter((s) => s.todayStatus === 'Pending').length,
    dueMaintenance: state.maintenanceTasks.filter((t) => t.status !== 'Completed').length,
    overdueCheckIns: state.relationships.filter((r) => r.overdueCheckIn).length,
  };

  const canvasBg =
    theme.mood === 'sanctuary'
      ? 'bg-[#F6F1E6] dark:bg-[#0E1619]'
      : 'bg-[#F4F6FC] dark:bg-[#0E1326]';

  return (
    <div className={`min-h-screen flex ${canvasBg} text-slate-900 dark:text-slate-100`}>
      <Sidebar
        householdName={state.householdName}
        inviteCode={cloud.activeHousehold?.inviteCode ?? null}
        activeHub={activeHub}
        onSelectHub={(hub) => {
          setActiveHub(hub);
          setSearchQuery('');
        }}
        members={state.members}
        activeMemberId={state.activeMemberId}
        onSelectMember={store.setActiveMember}
        counts={counts}
        dark={theme.dark}
        mood={theme.mood}
        onToggleDark={store.toggleDarkMode}
        onToggleMood={() =>
          store.setMoodTheme(theme.mood === 'indigo' ? 'sanctuary' : 'indigo')
        }
        onOpenConnect={() => setConnectModalOpen(true)}
        onExportCsv={store.exportMasterCsv}
        onResetDemo={store.resetDemoData}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#10162B]/90 backdrop-blur px-4 sm:px-8 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 lg:hidden shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap">
                {state.householdName}
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
              <span className="font-semibold text-slate-900 dark:text-white truncate">
                {HUB_TITLES[activeHub]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeHub !== 'dashboard' && (
              <div className="relative hidden md:block w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Filter ${HUB_TITLES[activeHub].toLowerCase()}...`}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-slate-400"
                />
              </div>
            )}
            <button
              type="button"
              onClick={() => setConnectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>
                {cloud.activeHousehold
                  ? `Code ${cloud.activeHousehold.inviteCode}`
                  : 'Connect Android'}
              </span>
            </button>
          </div>
        </header>

        {cloud.lastError && !connectModalOpen && (
          <div className="mx-4 sm:mx-8 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200">
            <span>{cloud.lastError}</span>
            <button
              type="button"
              onClick={store.clearCloudError}
              className="font-semibold underline whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeHub === 'dashboard' && (
            <DashboardHub
              state={state}
              mood={theme.mood}
              onNavigate={setActiveHub}
              onToggleGrocery={store.toggleGrocery}
              onCycleMealStatus={store.cycleMealStatus}
              onLogDose={store.logHealthDose}
              onToggleNote={store.toggleNoteComplete}
              onAddNote={(title, body, dueLabel, author) =>
                store.addNote({ title, body, dueLabel, author, pinned: false })
              }
            />
          )}

          {activeHub === 'kitchen' && (
            <KitchenHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onCycleMealStatus={store.cycleMealStatus}
              onToggleRecipeFavorite={store.toggleRecipeFavorite}
              onAddRecipe={store.addRecipe}
              onToggleGrocery={store.toggleGrocery}
              onAddGrocery={store.addGrocery}
              onRemoveGrocery={store.removeGrocery}
              onAdjustInventory={store.adjustInventory}
            />
          )}

          {activeHub === 'chores' && (
            <ChoresHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onToggleChore={store.toggleChore}
              onAddChore={store.addChore}
            />
          )}

          {activeHub === 'finance' && (
            <FinanceHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onToggleBillPaid={store.toggleBillPaid}
              onAddBill={store.addBill}
              onAdjustJar={store.adjustHomeBankJar}
            />
          )}

          {activeHub === 'health' && (
            <HealthHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onLogDose={store.logHealthDose}
              onAddSchedule={store.addHealthSchedule}
              onAdjustCabinet={store.adjustCabinetItem}
            />
          )}

          {activeHub === 'calendar' && (
            <CalendarMaintenanceHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onAddEvent={store.addCalendarEvent}
              onToggleMaintenance={store.toggleMaintenanceComplete}
            />
          )}

          {activeHub === 'library' && (
            <LibraryHub
              state={state}
              mood={theme.mood}
              searchQuery={searchQuery}
              onAdvancePages={store.advanceBookPages}
              onLogGoalMinutes={store.logGoalMinutes}
            />
          )}

          {activeHub === 'relationships' && (
            <RelationshipsHub
              state={state}
              searchQuery={searchQuery}
              onLogCheckIn={store.logRelationshipCheckIn}
            />
          )}

          {activeHub === 'roles' && (
            <RolesHub
              state={state}
              searchQuery={searchQuery}
              onTogglePreBirth={store.togglePreBirthItem}
            />
          )}
        </main>
      </div>

      <HouseholdConnectModal
        open={connectModalOpen}
        onClose={() => setConnectModalOpen(false)}
        mood={theme.mood}
        initialInviteCode={pendingInviteCode}
        onClearInitialInviteCode={handleClearInvite}
        isConfigured={cloud.isConfigured}
        userEmail={cloud.userEmail}
        userName={cloud.userName}
        households={cloud.households}
        activeHousehold={cloud.activeHousehold}
        syncBusy={cloud.syncBusy}
        realtimeConnected={cloud.realtimeConnected}
        lastError={cloud.lastError}
        verification={cloud.verification}
        onSignInGoogle={store.signInGoogle}
        onSignOut={store.signOut}
        onJoinByCode={store.joinHouseholdByCode}
        onCreateHousehold={store.createHousehold}
        onSelectHousehold={store.selectHousehold}
        onRefreshCloud={store.refreshFromCloud}
        onSeedCloud={store.seedCurrentHousehold}
        onVerifySchema={store.verifySchema}
      />

      <OfflineIndicator onReconnect={handleReconnect} />
    </div>
  );
}

export default App;
