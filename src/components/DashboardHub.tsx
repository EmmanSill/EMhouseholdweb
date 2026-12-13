import { useState } from 'react';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { formatCurrency } from '../hooks/useFamilyOSStore';
import type { FamilyOSState, HealthSchedule, HubId, MoodTheme } from '../types/familyos';

interface DashboardHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  onNavigate: (hub: HubId) => void;
  onToggleGrocery: (id: string) => void;
  onCycleMealStatus: (id: string) => void;
  onLogDose: (id: string, status: HealthSchedule['todayStatus']) => void;
  onToggleNote: (id: string) => void;
  onAddNote: (title: string, body: string, dueLabel: string, author: string) => void;
}

export function DashboardHub({
  state,
  mood,
  onNavigate,
  onToggleGrocery,
  onCycleMealStatus,
  onLogDose,
  onToggleNote,
  onAddNote,
}: DashboardHubProps) {
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDue, setNoteDue] = useState('Tonight');

  const activeMember =
    state.members.find((m) => m.id === state.activeMemberId) ?? state.members[0];

  const neededGroceries = state.groceries.filter((g) => !g.isPurchased);
  const openChores = state.chores.filter((c) => !c.completed);
  const unpaidBills = state.bills.filter((b) => !b.paidThisMonth);
  const unpaidTotalCents = unpaidBills.reduce((acc, b) => acc + b.amountCents, 0);
  const pendingMeds = state.healthSchedules.filter((s) => s.todayStatus === 'Pending');
  const dueMaintenance = state.maintenanceTasks.filter((t) => t.status !== 'Completed');
  const todayMeals = state.plannedMeals.filter((m) => m.dateOffset === 0);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724] dark:hover:bg-[#F3C97A]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326] dark:hover:bg-[#849DFF]';

  const handleQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    onAddNote(noteTitle.trim(), '', noteDue.trim() || 'Soon', activeMember.name);
    setNoteTitle('');
  };

  return (
    <div className="space-y-8">
      {/* Hero Briefing Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 sm:p-8">
          <div className="space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {state.householdName} · Signed in as {activeMember.name}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              Good day, {activeMember.name}. Your home is in sync.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {neededGroceries.length} grocery items need restocking, {openChores.length} household
              chores are open, and {pendingMeds.length} daily health routines remain for today.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onNavigate('kitchen')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${accentBtn}`}
            >
              <span>Open Kitchen &amp; Meals</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap"
            >
              <span>Review Bills</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap"
            >
              <span>Family Calendar</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-800 to-slate-900 min-h-[220px]">
          <img
            src="/images/peaceful-home.jpg"
            alt="Warm sunlit family sanctuary living room"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent flex flex-col justify-end p-6">
            <p className="text-xs font-medium text-white/80">Tonight’s Family Rhythm</p>
            <p className="mt-1 font-display text-xl font-semibold text-white">
              Lemon Herb Chicken at 18:45 · Weekly Check-In
            </p>
            <p className="mt-1 text-xs text-white/75">
              Allergy watch active: Shellfish (Sarah) · Tree Nuts (Chloe) · Peanuts (Leo)
            </p>
          </div>
        </div>
      </section>

      {/* Full-width KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('kitchen')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Shopping needed</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {neededGroceries.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {state.groceries.filter((g) => !g.isPurchased && g.reason === 'Out of Stock').length} out
            of stock
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('chores')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Open chores</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {openChores.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {state.chores.filter((c) => c.completed).length} completed today
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('finance')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Bills due</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(unpaidTotalCents, state.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {unpaidBills.length} unpaid this month
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('calendar')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Home maintenance
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {dueMaintenance.length}
          </div>
          <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            {state.maintenanceTasks.filter((t) => t.status === 'Overdue').length} overdue check
          </div>
        </button>
      </section>

      {/* Main Operational Split */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Today's Meal Board */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Today’s Meal Board
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Click a meal status to advance prep progress
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kitchen')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            >
              Full schedule
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {todayMeals.map((meal) => (
              <div key={meal.id} className="py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {meal.title}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {meal.slot} · <span className="font-mono tabular-nums">{meal.servingTime}</span>{' '}
                    · Chef {meal.cookName} · {meal.servings} servings
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onCycleMealStatus(meal.id)}
                  className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  {meal.status}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Priority Shopping Queue */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Priority Shopping Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Auto-synced from pantry lows and meal plan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kitchen')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            >
              Manage list
            </button>
          </div>

          {neededGroceries.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              All planned grocery items have been purchased.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {neededGroceries.slice(0, 5).map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        {item.quantity} {item.unit}
                      </span>{' '}
                      · {item.reason} · Assigned to {item.assignedTo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleGrocery(item.id)}
                    className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Mark bought
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Health & Notes Row */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Daily Medications & Supplements */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Today’s Health Routines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Log doses directly from the dashboard
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('health')}
              className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
            >
              Medicine cabinet
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.healthSchedules.map((sched) => (
              <div key={sched.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {sched.name} — {sched.memberName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {sched.dosage} ·{' '}
                    <span className="font-mono tabular-nums">{sched.reminderTimes.join(', ')}</span>{' '}
                    ·{' '}
                    <span
                      className={
                        sched.todayStatus === 'Taken'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : sched.todayStatus === 'Skipped'
                          ? 'text-amber-700 dark:text-amber-400 font-medium'
                          : ''
                      }
                    >
                      {sched.todayStatus}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onLogDose(sched.id, sched.todayStatus === 'Taken' ? 'Pending' : 'Taken')
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      sched.todayStatus === 'Taken'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {sched.todayStatus === 'Taken' ? 'Taken' : 'Log taken'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Household Pinned Notes */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Household Notes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Quick reminders visible to everyone at home
              </p>
            </div>
          </div>

          <form onSubmit={handleQuickNote} className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Add a reminder for the household..."
              className="flex-1 min-w-[180px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none focus:border-slate-400"
            />
            <input
              type="text"
              value={noteDue}
              onChange={(e) => setNoteDue(e.target.value)}
              placeholder="When"
              className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400"
            />
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors whitespace-nowrap ${accentBtn}`}
            >
              <Plus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </form>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.notes.map((note) => (
              <div key={note.id} className="py-3 flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onToggleNote(note.id)}
                  className="flex items-start gap-3 text-left min-w-0 flex-1"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      note.completed
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {note.completed && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-medium ${
                        note.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {note.title}
                    </span>
                    {note.body && (
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {note.body}
                      </span>
                    )}
                    <span className="block text-xs text-slate-400 dark:text-slate-500 mt-1">
                      {note.dueLabel} · Added by {note.author}
                    </span>
                  </span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
