import type { FamilyOSState, MoodTheme } from '../types/familyos';

interface LibraryHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onAdvancePages: (id: string, delta: number) => void;
  onLogGoalMinutes: (id: string, minutes: number) => void;
}

export function LibraryHub({
  state,
  mood,
  searchQuery,
  onAdvancePages,
  onLogGoalMinutes,
}: LibraryHubProps) {
  const q = searchQuery.trim().toLowerCase();
  const matches = (v: string) => !q || v.toLowerCase().includes(q);

  const barFill =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] dark:bg-[#E7C278]'
      : 'bg-[#364FC7] dark:bg-[#6E86FF]';

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[170px] flex items-end">
        <img
          src="/images/library-hero.jpg"
          alt="Sunlit home library and reading sanctuary"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative z-10 w-full bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-6">
          <p className="text-xs text-white/75">Library &amp; Growth Sanctuary</p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold text-white">
            Home Bookshelf, Focus Blocks &amp; Learning Streaks
          </h2>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Family Library */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Family Bookshelf
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Track reading progress, shelf location, and books lent to friends
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.books
              .filter((b) => matches(`${b.title} ${b.author} ${b.readerName} ${b.category}`))
              .map((book) => {
                const pct = Math.min(100, Math.round((book.currentPage / book.totalPages) * 100));
                return (
                  <div key={book.id} className="py-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {book.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {book.author} · Reader: {book.readerName} · {book.shelfLocation}
                          {book.lentTo ? ` · Lent to ${book.lentTo}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={book.currentPage >= book.totalPages}
                        onClick={() => onAdvancePages(book.id, 15)}
                        className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 whitespace-nowrap"
                      >
                        {book.currentPage >= book.totalPages ? 'Finished' : '+15 pages'}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${barFill}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {book.currentPage}/{book.totalPages} ({pct}%)
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Takeaway: {book.takeaway}
                    </p>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Personal Growth Goals */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Weekly Focus &amp; Growth Goals
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Log 20-minute focus sessions to build family learning streaks
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.growthGoals
              .filter((g) => matches(`${g.title} ${g.memberName} ${g.pillar}`))
              .map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.loggedMinutesThisWeek / goal.targetMinutesPerWeek) * 100)
                );
                return (
                  <div key={goal.id} className="py-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">
                          {goal.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {goal.memberName} · {goal.pillar} ·{' '}
                          <span className="font-mono tabular-nums">{goal.streakDays}-day streak</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLogGoalMinutes(goal.id, 20)}
                        className="shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        Log +20m
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full ${barFill}`} style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {goal.loggedMinutesThisWeek}/{goal.targetMinutesPerWeek} min
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300">{goal.habitPrompt}</p>
                  </div>
                );
              })}
          </div>
        </div>
      </section>
    </div>
  );
}
