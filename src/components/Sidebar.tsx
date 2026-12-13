import {
  BookOpen,
  CalendarDays,
  CheckSquare,
  Download,
  Heart,
  Home,
  LayoutDashboard,
  Moon,
  Palette,
  Pill,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sun,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import type { FamilyMember, HubId, MoodTheme } from '../types/familyos';
import { PWAInstallButton } from './PWAInstallButton';

interface NavCountSummary {
  shoppingNeeded: number;
  openChores: number;
  unpaidBills: number;
  pendingMeds: number;
  dueMaintenance: number;
  overdueCheckIns: number;
}

interface SidebarProps {
  householdName: string;
  inviteCode?: string | null;
  activeHub: HubId;
  onSelectHub: (hub: HubId) => void;
  members: FamilyMember[];
  activeMemberId: string;
  onSelectMember: (id: string) => void;
  counts: NavCountSummary;
  dark: boolean;
  mood: MoodTheme;
  onToggleDark: () => void;
  onToggleMood: () => void;
  onOpenConnect: () => void;
  onExportCsv: () => void;
  onResetDemo: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface NavGroup {
  label: string;
  items: {
    id: HubId;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[];
}

export function Sidebar({
  householdName,
  inviteCode,
  activeHub,
  onSelectHub,
  members,
  activeMemberId,
  onSelectMember,
  counts,
  dark,
  mood,
  onToggleDark,
  onToggleMood,
  onOpenConnect,
  onExportCsv,
  onResetDemo,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: NavGroup[] = [
    {
      label: 'Command',
      items: [
        { id: 'dashboard', label: 'Household Dashboard', icon: LayoutDashboard },
        { id: 'calendar', label: 'Calendar & Maintenance', icon: CalendarDays, count: counts.dueMaintenance },
        { id: 'finance', label: 'Finance & Home Bank', icon: Wallet, count: counts.unpaidBills },
      ],
    },
    {
      label: 'Kitchen & Home',
      items: [
        { id: 'kitchen', label: 'Kitchen & Meals', icon: UtensilsCrossed, count: counts.shoppingNeeded },
        { id: 'chores', label: 'Tasks & Chores', icon: CheckSquare, count: counts.openChores },
        { id: 'health', label: 'Health & Medicine', icon: Pill, count: counts.pendingMeds },
      ],
    },
    {
      label: 'Family & Growth',
      items: [
        { id: 'library', label: 'Library & Growth', icon: BookOpen },
        { id: 'relationships', label: 'Relationships', icon: Heart, count: counts.overdueCheckIns },
        { id: 'roles', label: 'Roles & Parenting', icon: ShieldCheck },
      ],
    },
  ];

  const sidebarSurface =
    mood === 'sanctuary'
      ? 'bg-gradient-to-b from-[#1C3531] to-[#122320] text-[#F8F4EC]'
      : 'bg-gradient-to-b from-[#2B3E9E] to-[#1A2663] text-white';

  const activeItemBg =
    mood === 'sanctuary' ? 'bg-white/15 text-[#F8F4EC]' : 'bg-white/18 text-white';

  const content = (
    <aside
      className={`flex h-full w-[264px] shrink-0 flex-col justify-between ${sidebarSurface} px-4 py-5 select-none`}
    >
      <div className="flex flex-col gap-5 overflow-y-auto pr-0.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
              <Home className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold leading-tight tracking-tight truncate">
                FamilyOS
              </div>
              <div className="text-xs text-white/70 truncate">{householdName}</div>
            </div>
          </div>
          {mobileOpen && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="px-1">
          <label htmlFor="active-member-select" className="block text-xs text-white/65 mb-1.5">
            Active member
          </label>
          <select
            id="active-member-select"
            value={activeMemberId}
            onChange={(e) => onSelectMember(e.target.value)}
            className="w-full rounded-lg border border-white/18 bg-white/10 px-3 py-2 text-sm font-medium text-white outline-none focus:border-white/50"
          >
            {members.map((member) => (
              <option key={member.id} value={member.id} className="bg-slate-900 text-white">
                {member.name} — {member.role}
              </option>
            ))}
          </select>
        </div>

        <nav className="flex flex-col gap-5" aria-label="Household workspaces">
          {groups.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 pb-1.5 text-xs font-medium text-white/55">
                {group.label}
              </div>
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeHub === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectHub(item.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2.5 text-left text-sm font-medium transition-colors duration-150 ${
                        isActive ? activeItemBg : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 opacity-90" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && item.count > 0 && (
                        <span className="font-mono text-xs tabular-nums text-white/75 shrink-0">
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      <div className="mt-4 border-t border-white/15 pt-4 flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleDark}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-medium text-white/90 hover:bg-white/18 transition-colors whitespace-nowrap"
          >
            {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMood}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-2 text-xs font-medium text-white/90 hover:bg-white/18 transition-colors whitespace-nowrap"
          >
            <Palette className="h-3.5 w-3.5" />
            <span>{mood === 'indigo' ? 'Sanctuary' : 'Indigo'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenConnect();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/16 px-3 py-2 text-xs font-medium text-white hover:bg-white/24 transition-colors whitespace-nowrap"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>{inviteCode ? `Android Paired · ${inviteCode}` : 'Connect Android App'}</span>
        </button>

        <PWAInstallButton />

        <button
          type="button"
          onClick={onExportCsv}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/12 px-3 py-2 text-xs font-medium text-white hover:bg-white/20 transition-colors whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download Household CSV</span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs text-white/65 hover:bg-white/8 hover:text-white/90 transition-colors whitespace-nowrap"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset sample data</span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:sticky lg:top-0 lg:h-screen">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
