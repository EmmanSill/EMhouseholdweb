import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { FamilyOSState, HealthSchedule, MoodTheme } from '../types/familyos';

interface HealthHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onLogDose: (id: string, status: HealthSchedule['todayStatus']) => void;
  onAddSchedule: (schedule: Omit<HealthSchedule, 'id' | 'todayStatus'>) => void;
  onAdjustCabinet: (id: string, delta: number) => void;
}

export function HealthHub({
  state,
  mood,
  searchQuery,
  onLogDose,
  onAddSchedule,
  onAdjustCabinet,
}: HealthHubProps) {
  const [name, setName] = useState('');
  const [memberName, setMemberName] = useState(state.members[0]?.name ?? 'Sarah');
  const [dosage, setDosage] = useState('');
  const [time, setTime] = useState('08:00');
  const [kind, setKind] = useState<HealthSchedule['kind']>('Supplement');

  const q = searchQuery.trim().toLowerCase();
  const matches = (v: string) => !q || v.toLowerCase().includes(q);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326]';

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddSchedule({
      name: name.trim(),
      memberName,
      kind,
      dosage: dosage.trim() || '1 dose',
      purpose: 'Daily wellness routine',
      reminderTimes: [time || '08:00'],
    });
    setName('');
    setDosage('');
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[170px] flex items-end">
        <img
          src="/images/health-hero.jpg"
          alt="Family health and medicine sanctuary"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative z-10 w-full bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-6">
          <p className="text-xs text-white/75">Health &amp; Medicine Hub</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white">
            Daily Medications, Supplements &amp; Family Cabinet
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-white/80">
            Allergy profiles on file: Shellfish (Sarah) · Tree Nuts (Chloe) · Peanuts (Leo)
          </p>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Daily Routines */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-5">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Medication &amp; Supplement Schedules
            </h3>
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Medication or supplement"
              className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none"
            />
            <select
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white"
            >
              {state.members.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="Dosage"
              className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white outline-none"
            />
            <button
              type="submit"
              className={`sm:col-span-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${accentBtn}`}
            >
              Add
            </button>
            <div className="sm:col-span-12 flex items-center gap-3 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
              <label className="flex items-center gap-1.5">
                <span>Type</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as HealthSchedule['kind'])}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                >
                  <option value="Supplement">Supplement</option>
                  <option value="Medication">Medication</option>
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span>Time</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 font-mono text-xs text-slate-800 dark:text-slate-200"
                />
              </label>
            </div>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.healthSchedules
              .filter((s) => matches(`${s.name} ${s.memberName} ${s.purpose}`))
              .map((sched) => (
                <div key={sched.id} className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {sched.name} — {sched.memberName}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {sched.kind} · {sched.dosage} ·{' '}
                      <span className="font-mono tabular-nums">
                        {sched.reminderTimes.join(', ')}
                      </span>{' '}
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
                      onClick={() => onLogDose(sched.id, 'Taken')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        sched.todayStatus === 'Taken'
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      Taken
                    </button>
                    <button
                      type="button"
                      onClick={() => onLogDose(sched.id, 'Skipped')}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      Skip
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Medicine Cabinet */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Medicine Cabinet Inventory
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Monitor emergency doses, expirations, and age-safety notes
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.medicineCabinet
              .filter((c) => matches(`${c.name} ${c.activeIngredient} ${c.storageLocation}`))
              .map((item) => {
                const isLow = item.quantity <= item.lowStockThreshold;
                return (
                  <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.storageLocation} · Exp{' '}
                        <span className="font-mono tabular-nums">{item.expiryDate}</span>
                        {isLow ? (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            {' '}
                            · Restock threshold reached
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {item.safetyNote}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAdjustCabinet(item.id, -1)}
                        aria-label={`Decrease ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[68px] text-center font-mono text-xs tabular-nums text-slate-900 dark:text-white">
                        {item.quantity} {item.unitLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onAdjustCabinet(item.id, 1)}
                        aria-label={`Increase ${item.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </section>

      {/* Active Health Notes & Complaints */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
        <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800">
          Tracked Symptoms &amp; Home Care Notes
        </h3>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {state.healthComplaints.map((comp) => (
            <div key={comp.id} className="py-4">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {comp.title} — {comp.memberName}
              </div>
              <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {comp.severity} · {comp.status} · Started {comp.onsetDate}
              </div>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Symptoms: {comp.symptoms}
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Care plan: {comp.remedyNote}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
