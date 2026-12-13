import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import type { ChoreTask, FamilyOSState, MoodTheme } from '../types/familyos';

interface ChoresHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onToggleChore: (id: string) => void;
  onAddChore: (chore: Omit<ChoreTask, 'id' | 'completed'>) => void;
}

export function ChoresHub({
  state,
  mood,
  searchQuery,
  onToggleChore,
  onAddChore,
}: ChoresHubProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done'>('all');
  const [title, setTitle] = useState('');
  const [zone, setZone] = useState('Kitchen');
  const [assignedTo, setAssignedTo] = useState(state.members[2]?.name ?? 'Chloe');
  const [points, setPoints] = useState('15');

  const q = searchQuery.trim().toLowerCase();
  const filtered = state.chores.filter((c) => {
    const statusOk =
      statusFilter === 'all' ||
      (statusFilter === 'open' && !c.completed) ||
      (statusFilter === 'done' && c.completed);
    const queryOk =
      !q || `${c.title} ${c.zone} ${c.assignedTo}`.toLowerCase().includes(q);
    return statusOk && queryOk;
  });

  const sortedMembers = [...state.members].sort((a, b) => b.points - a.points);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326]';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddChore({
      title: title.trim(),
      zone,
      assignedTo,
      dueLabel: 'Today',
      points: Math.max(5, Number(points) || 15),
    });
    setTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Family Points Standings */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {sortedMembers.map((member, index) => (
          <div
            key={member.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{member.role}</span>
              <span className="font-mono tabular-nums">#{index + 1}</span>
            </div>
            <div className="mt-2 font-display text-xl font-semibold text-slate-900 dark:text-white">
              {member.name}
            </div>
            <div className="mt-1 font-mono text-sm tabular-nums text-slate-600 dark:text-slate-300">
              {member.points} pts earned
            </div>
          </div>
        ))}
      </section>

      {/* Add Chore & Active Board */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
              Household Chores &amp; Stewardship
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Completing a chore automatically awards points to the assigned family member
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 p-1">
            {(['all', 'open', 'done'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setStatusFilter(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  statusFilter === mode
                    ? 'bg-white dark:bg-[#141B34] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {mode === 'all' ? 'All' : mode === 'open' ? 'Open' : 'Completed'}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Add chore (e.g., Vacuum hallway stairs)"
            className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-slate-400"
          />
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2.5 text-sm text-slate-900 dark:text-white"
          >
            <option value="Kitchen">Kitchen</option>
            <option value="Living Room">Living Room</option>
            <option value="Laundry">Laundry</option>
            <option value="Mudroom">Mudroom</option>
            <option value="Garage">Garage</option>
          </select>
          <select
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2.5 text-sm text-slate-900 dark:text-white"
          >
            {state.members.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={5}
            step={5}
            value={points}
            onChange={(e) => setPoints(e.target.value)}
            className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className={`sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap ${accentBtn}`}
          >
            <Plus className="h-4 w-4" />
            <span>Add chore</span>
          </button>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {filtered.length === 0 ? (
            <p className="py-8 text-sm text-slate-500 dark:text-slate-400">
              No chores match the current filter.
            </p>
          ) : (
            filtered.map((chore) => (
              <div key={chore.id} className="py-3.5 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onToggleChore(chore.id)}
                  className="flex items-start gap-3 text-left min-w-0 flex-1"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      chore.completed
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {chore.completed && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-medium ${
                        chore.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {chore.title}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {chore.assignedTo} · {chore.zone} · {chore.dueLabel}
                    </span>
                  </span>
                </button>
                <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  +{chore.points} pts
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
