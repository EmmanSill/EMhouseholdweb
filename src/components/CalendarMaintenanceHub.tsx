import { useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { formatCurrency } from '../hooks/useFamilyOSStore';
import type { CalendarEvent, FamilyOSState, MoodTheme } from '../types/familyos';

interface CalendarMaintenanceHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onAddEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  onToggleMaintenance: (id: string) => void;
}

export function CalendarMaintenanceHub({
  state,
  mood,
  searchQuery,
  onAddEvent,
  onToggleMaintenance,
}: CalendarMaintenanceHubProps) {
  const [title, setTitle] = useState('');
  const [dateLabel, setDateLabel] = useState('Tomorrow');
  const [startTime, setStartTime] = useState('17:00');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<CalendarEvent['category']>('Family');

  const q = searchQuery.trim().toLowerCase();
  const matches = (v: string) => !q || v.toLowerCase().includes(q);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326]';

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      title: title.trim(),
      dateLabel: dateLabel.trim() || 'Upcoming',
      startTime: startTime || '17:00',
      endTime: '18:00',
      category,
      members: state.members.map((m) => m.name),
      location: location.trim() || 'Home',
    });
    setTitle('');
    setLocation('');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* Shared Family Calendar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-5">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Shared Family Calendar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Appointments, family dinners, practices, and service windows
          </p>
        </div>

        <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title"
            className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none"
          />
          <input
            type="text"
            value={dateLabel}
            onChange={(e) => setDateLabel(e.target.value)}
            placeholder="Day"
            className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white outline-none"
          />
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2 py-2 font-mono text-xs text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className={`sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${accentBtn}`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add</span>
          </button>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location or note (optional)"
            className="sm:col-span-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
            className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-xs text-slate-900 dark:text-white"
          >
            <option value="Family">Family</option>
            <option value="Appointment">Appointment</option>
            <option value="Reminder">Reminder</option>
            <option value="Task">Task</option>
          </select>
        </form>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {state.calendarEvents
            .filter((ev) => matches(`${ev.title} ${ev.location} ${ev.category} ${ev.dateLabel}`))
            .map((ev) => (
              <div key={ev.id} className="py-3.5">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {ev.dateLabel} ·{' '}
                  <span className="font-mono tabular-nums">
                    {ev.startTime}–{ev.endTime}
                  </span>{' '}
                  · {ev.category}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {ev.title}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {ev.location} · {ev.members.join(', ')}
                </div>
              </div>
            ))}
        </div>
      </section>

      {/* Home Maintenance Schedule */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Home Maintenance &amp; Systems
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Preventive HVAC, plumbing, safety, and seasonal home checks
          </p>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {state.maintenanceTasks
            .filter((t) => matches(`${t.title} ${t.system} ${t.assignedTo} ${t.status}`))
            .map((task) => {
              const done = task.status === 'Completed';
              return (
                <div key={task.id} className="py-4 flex items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => onToggleMaintenance(task.id)}
                    className="flex items-start gap-3 text-left min-w-0 flex-1"
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {done && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-sm font-semibold ${
                          done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {task.system} · Assigned to {task.assignedTo} ·{' '}
                        <span
                          className={
                            task.status === 'Overdue'
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : task.status === 'Due Soon'
                              ? 'text-amber-700 dark:text-amber-400 font-medium'
                              : task.status === 'Completed'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : ''
                          }
                        >
                          {task.status} ({task.dueLabel})
                        </span>
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {task.notes}
                      </span>
                    </span>
                  </button>
                  {task.estimatedCostCents > 0 && (
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {formatCurrency(task.estimatedCostCents, state.currencySymbol)}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      </section>
    </div>
  );
}
