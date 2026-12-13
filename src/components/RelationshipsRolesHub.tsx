import { Check } from 'lucide-react';
import { formatCurrency } from '../hooks/useFamilyOSStore';
import type { FamilyOSState } from '../types/familyos';

interface RelationshipsHubProps {
  state: FamilyOSState;
  searchQuery: string;
  onLogCheckIn: (id: string) => void;
}

export function RelationshipsHub({
  state,
  searchQuery,
  onLogCheckIn,
}: RelationshipsHubProps) {
  const q = searchQuery.trim().toLowerCase();
  const matches = (v: string) => !q || v.toLowerCase().includes(q);
  const totalGiftBudgetCents = state.relationships.reduce(
    (sum, p) => sum + p.giftBudgetCents,
    0
  );

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Care circle contacts
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {state.relationships.length}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Extended family &amp; trusted neighbors
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Check-ins overdue
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {state.relationships.filter((r) => r.overdueCheckIn).length}
          </div>
          <div className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            Log a call or message to reset rhythm
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Annual gift allocation
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(totalGiftBudgetCents, state.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tracked across birthdays &amp; milestones
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-white">
            Family Tree, Check-Ins &amp; Gift Ideas
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {state.relationships
            .filter((p) =>
              matches(`${p.fullName} ${p.roleOrTitle} ${p.category} ${p.giftIdeas} ${p.notes}`)
            )
            .map((person) => (
              <div
                key={person.id}
                className="py-4 flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-base font-semibold text-slate-900 dark:text-white">
                    {person.fullName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {person.roleOrTitle} · {person.category} · Love language: {person.loveLanguage} ·
                    Birthday: {person.birthdayLabel}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                    Gift ideas: {person.giftIdeas} (
                    <span className="font-mono tabular-nums">
                      {formatCurrency(person.giftBudgetCents, state.currencySymbol)}
                    </span>
                    )
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {person.notes} · {person.phone}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <div
                      className={`text-xs font-medium ${
                        person.overdueCheckIn
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {person.daysSinceContact === 0
                        ? 'Checked in today'
                        : `${person.daysSinceContact}d since contact`}
                    </div>
                    <div className="text-xs text-slate-400">{person.checkInFrequency} cadence</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLogCheckIn(person.id)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    Log check-in
                  </button>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}

interface RolesHubProps {
  state: FamilyOSState;
  searchQuery: string;
  onTogglePreBirth: (id: string) => void;
}

export function RolesHub({ state, searchQuery, onTogglePreBirth }: RolesHubProps) {
  const q = searchQuery.trim().toLowerCase();
  const matches = (v: string) => !q || v.toLowerCase().includes(q);
  const doneCount = state.preBirthChecklist.filter((i) => i.completed).length;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[170px] flex items-end">
        <img
          src="/images/roles-hero.jpg"
          alt="Family roles, charter, and parenting stewardship"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative z-10 w-full bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-6">
          <p className="text-xs text-white/75">Roles &amp; Parenting Hub</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white">
            Household Role Charters, Core Values &amp; Readiness
          </h2>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Member Role Charters */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Member Role Charters
            </h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.roleCharters
              .filter((rc) =>
                matches(`${rc.memberName} ${rc.roles.join(' ')} ${rc.householdMission}`)
              )
              .map((charter) => (
                <div key={charter.id} className="py-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {charter.memberName}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {charter.roles.join(' · ')}
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {charter.householdMission}
                  </p>
                </div>
              ))}
          </div>
        </div>

        {/* Readiness Checklist */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                Family Readiness Checklist
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pre-birth &amp; seasonal home preparedness milestones
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {doneCount}/{state.preBirthChecklist.length}
            </span>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.preBirthChecklist
              .filter((p) => matches(`${p.title} ${p.phase} ${p.dueTarget}`))
              .map((item) => (
                <div key={item.id} className="py-3.5">
                  <button
                    type="button"
                    onClick={() => onTogglePreBirth(item.id)}
                    className="flex items-start gap-3 text-left w-full"
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        item.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.completed && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span>
                      <span
                        className={`block text-sm font-medium ${
                          item.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.phase} · {item.dueTarget}
                      </span>
                    </span>
                  </button>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
        <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white pb-4 border-b border-slate-100 dark:border-slate-800">
          Family Core Values
        </h3>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6">
          {state.coreValues.map((val, idx) => (
            <div key={val.id} className="space-y-1.5">
              <div className="text-xs font-mono text-slate-400">0{idx + 1}.</div>
              <div className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {val.title}
              </div>
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {val.tagline}
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                {val.practiceNote}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
