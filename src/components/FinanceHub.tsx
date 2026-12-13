import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatCurrency } from '../hooks/useFamilyOSStore';
import type { FamilyOSState, MoodTheme, RecurringBill } from '../types/familyos';

interface FinanceHubProps {
  state: FamilyOSState;
  mood: MoodTheme;
  searchQuery: string;
  onToggleBillPaid: (id: string) => void;
  onAddBill: (bill: Omit<RecurringBill, 'id' | 'paidThisMonth'>) => void;
  onAdjustJar: (id: string, deltaCents: number) => void;
}

export function FinanceHub({
  state,
  mood,
  searchQuery,
  onToggleBillPaid,
  onAddBill,
  onAdjustJar,
}: FinanceHubProps) {
  const [billName, setBillName] = useState('');
  const [billCategory, setBillCategory] = useState('Utilities');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('15');

  const q = searchQuery.trim().toLowerCase();
  const matches = (text: string) => !q || text.toLowerCase().includes(q);

  const cur = state.currencySymbol;
  const cashTotal = state.accounts
    .filter((a) => a.type !== 'Credit Card')
    .reduce((sum, a) => sum + a.balanceCents, 0);
  const cardBalance = state.accounts
    .filter((a) => a.type === 'Credit Card')
    .reduce((sum, a) => sum + a.balanceCents, 0);
  const unpaidBillsTotal = state.bills
    .filter((b) => !b.paidThisMonth)
    .reduce((sum, b) => sum + b.amountCents, 0);
  const homeBankTotal = state.homeBankJars.reduce((sum, j) => sum + j.balanceCents, 0);

  const accentBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#284D47] dark:bg-[#E7C278] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#6E86FF] dark:text-[#0E1326]';

  const handleAddBill = (e: React.FormEvent) => {
    e.preventDefault();
    const dollars = Number(billAmount);
    if (!billName.trim() || !Number.isFinite(dollars) || dollars <= 0) return;
    onAddBill({
      name: billName.trim(),
      category: billCategory,
      amountCents: Math.round(dollars * 100),
      dueDay: Math.min(31, Math.max(1, Number(billDueDay) || 15)),
      autoPay: false,
    });
    setBillName('');
    setBillAmount('');
  };

  return (
    <div className="space-y-6">
      {/* Financial KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Liquid cash &amp; reserves
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(cashTotal, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Across 3 deposit accounts
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Credit statement balance
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(cardBalance, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            9.9% credit utilization
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Remaining bills this month
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(unpaidBillsTotal, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {state.bills.filter((b) => !b.paidThisMonth).length} bills awaiting payment
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Kids Home Bank jars
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(homeBankTotal, cur)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Save, Spend &amp; Give totals
          </div>
        </div>
      </section>

      {/* Accounts & Recurring Bills */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Household Accounts &amp; Cards
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.accounts
              .filter((a) => matches(`${a.name} ${a.institution} ${a.type}`))
              .map((account) => (
                <div key={account.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {account.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {account.institution} · {account.type}
                      {account.apyPercent ? ` · ${account.apyPercent}% APY` : ''}
                      {account.dueDay ? ` · Due day ${account.dueDay}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(account.balanceCents, cur)}
                    </div>
                    {account.limitCents && (
                      <div className="font-mono text-xs tabular-nums text-slate-400">
                        Limit {formatCurrency(account.limitCents, cur)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6 space-y-4">
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
              Monthly Recurring Bills
            </h2>
          </div>

          <form onSubmit={handleAddBill} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={billName}
              onChange={(e) => setBillName(e.target.value)}
              placeholder="Bill name"
              className="sm:col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none"
            />
            <select
              value={billCategory}
              onChange={(e) => setBillCategory(e.target.value)}
              className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm text-slate-900 dark:text-white"
            >
              <option value="Utilities">Utilities</option>
              <option value="Housing">Housing</option>
              <option value="Insurance">Insurance</option>
              <option value="Kids & Activities">Kids &amp; Activities</option>
            </select>
            <input
              type="number"
              step="0.01"
              min="1"
              value={billAmount}
              onChange={(e) => setBillAmount(e.target.value)}
              placeholder="Amount"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white outline-none"
            />
            <input
              type="number"
              min={1}
              max={31}
              value={billDueDay}
              onChange={(e) => setBillDueDay(e.target.value)}
              placeholder="Day"
              className="sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 px-2 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white outline-none"
            />
            <button
              type="submit"
              className={`sm:col-span-2 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${accentBtn}`}
            >
              Add bill
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {state.bills
              .filter((b) => matches(`${b.name} ${b.category}`))
              .map((bill) => (
                <div key={bill.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        bill.paidThisMonth
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {bill.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      Due day <span className="font-mono tabular-nums">{bill.dueDay}</span> ·{' '}
                      {bill.category}
                      {bill.autoPay ? ' · Auto-pay' : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-medium tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(bill.amountCents, cur)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBillPaid(bill.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        bill.paidThisMonth
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {bill.paidThisMonth ? 'Paid' : 'Mark paid'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      </section>

      {/* Kids Home Bank Jars */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141B34] p-6">
        <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Home Bank Allowance Jars
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adjust Save, Spend, and Give balances in $5.00 increments
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {state.homeBankJars.map((jar) => (
            <div
              key={jar.id}
              className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3"
            >
              <div>
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {jar.memberName} · {jar.jarType}
                </div>
                <div className="font-mono text-base font-semibold tabular-nums text-slate-700 dark:text-slate-200 mt-0.5">
                  {formatCurrency(jar.balanceCents, cur)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onAdjustJar(jar.id, -500)}
                  aria-label={`Withdraw $5 from ${jar.memberName} ${jar.jarType}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustJar(jar.id, 500)}
                  aria-label={`Deposit $5 to ${jar.memberName} ${jar.jarType}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
