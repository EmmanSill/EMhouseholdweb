import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { buildOAuthCallbackUrl, buildShareableJoinUrl } from '../lib/supabaseClient';
import type { CloudHouseholdInfo, DeploymentVerification } from '../lib/supabaseSync';
import type { MoodTheme } from '../types/familyos';

interface HouseholdConnectModalProps {
  open: boolean;
  onClose: () => void;
  mood: MoodTheme;
  initialInviteCode?: string | null;
  onClearInitialInviteCode?: () => void;
  isConfigured: boolean;
  userEmail: string | null;
  userName: string | null;
  households: CloudHouseholdInfo[];
  activeHousehold: CloudHouseholdInfo | null;
  syncBusy: boolean;
  realtimeConnected: boolean;
  lastError: string | null;
  verification: DeploymentVerification | null;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onJoinByCode: (inviteCode: string, displayName: string, role: string) => Promise<boolean>;
  onCreateHousehold: (householdName: string, displayName: string) => Promise<boolean>;
  onSelectHousehold: (householdId: string) => Promise<void>;
  onRefreshCloud: () => Promise<void>;
  onSeedCloud: () => Promise<void>;
  onVerifySchema: () => Promise<void>;
}

export function HouseholdConnectModal({
  open,
  onClose,
  mood,
  initialInviteCode,
  onClearInitialInviteCode,
  isConfigured,
  userEmail,
  userName,
  households,
  activeHousehold,
  syncBusy,
  realtimeConnected,
  lastError,
  verification,
  onSignInGoogle,
  onSignOut,
  onJoinByCode,
  onCreateHousehold,
  onSelectHousehold,
  onRefreshCloud,
  onSeedCloud,
  onVerifySchema,
}: HouseholdConnectModalProps) {
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [inviteCode, setInviteCode] = useState(initialInviteCode ?? '');
  const [displayName, setDisplayName] = useState(userName ?? '');
  const [memberRole, setMemberRole] = useState('Parent');
  const [newHouseholdName, setNewHouseholdName] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    if (initialInviteCode) {
      setInviteCode(initialInviteCode);
      setMode('join');
    }
  }, [initialInviteCode]);

  useEffect(() => {
    if (userName && !displayName) {
      setDisplayName(userName);
    }
  }, [userName, displayName]);

  if (!open) return null;

  const primaryBtn =
    mood === 'sanctuary'
      ? 'bg-[#1C3531] text-[#F8F4EC] hover:bg-[#142724] dark:bg-[#F3C97A] dark:text-[#142724]'
      : 'bg-[#364FC7] text-white hover:bg-[#2B3E9E] dark:bg-[#849DFF] dark:text-[#10193F]';

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleCopyJoinLink = async (code: string) => {
    try {
      await navigator.clipboard.writeText(buildShareableJoinUrl(code));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted iframe
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onJoinByCode(inviteCode, displayName || userName || 'Family Member', memberRole);
    if (ok) {
      setInviteCode('');
      onClearInitialInviteCode?.();
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateHousehold(newHouseholdName, displayName || userName || 'Household Admin');
    if (ok) {
      setNewHouseholdName('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="connect-modal-title"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141C33] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <h2
              id="connect-modal-title"
              className="font-display text-xl font-semibold text-slate-900 dark:text-white"
            >
              Connect Android &amp; Cloud Sync
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Pair this web command center with your FamilyOS Android app over Supabase Postgres.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pairing dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {initialInviteCode && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-3 text-xs text-indigo-900 dark:text-indigo-200">
              Invite link detected for code{' '}
              <span className="font-mono font-semibold">{initialInviteCode}</span>.{' '}
              {userEmail
                ? 'Confirm your name below to join this household.'
                : 'Sign in with Google first to join this household automatically.'}
            </div>
          )}

          {lastError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
              {lastError}
            </div>
          )}

          {!isConfigured ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Smartphone className="h-4 w-4" />
                  <span>Supabase Environment Setup Needed</span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Add your Supabase project URL and public anon key in Vercel Environment Variables
                  (or Settings) to enable live Google Sign-In and Android sync:
                </p>
                <div className="rounded-lg bg-slate-900 text-slate-100 font-mono text-xs p-3 space-y-1">
                  <div>VITE_SUPABASE_URL=https://your-project.supabase.co</div>
                  <div>VITE_SUPABASE_ANON_KEY=your-public-anon-key</div>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add <span className="font-mono">{buildOAuthCallbackUrl()}</span> to Supabase
                  Authentication -&gt; URL Configuration -&gt; Redirect URLs.
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${primaryBtn}`}
                >
                  Continue in Local Preview
                </button>
              </div>
            </div>
          ) : !userEmail ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-5 space-y-3">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Step 1. Sign in with Google
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Sign in with Google to pair with your FamilyOS Android household using an
                  8-character invite code or shareable join link.
                </p>
                <button
                  type="button"
                  disabled={syncBusy}
                  onClick={() => void onSignInGoogle()}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${primaryBtn}`}
                >
                  <KeyRound className="h-4 w-4" />
                  <span>{syncBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 px-4 py-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {userName || userEmail}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {userEmail} · {realtimeConnected ? 'Live sync active' : 'Ready to sync'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              {activeHousehold && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Active Paired Household
                      </div>
                      <div className="text-base font-semibold text-slate-900 dark:text-white">
                        {activeHousehold.name}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold tracking-wider text-slate-900 dark:text-white">
                        {activeHousehold.inviteCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(activeHousehold.inviteCode)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopyJoinLink(activeHousehold.inviteCode)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                        <span>{copiedLink ? 'Link Copied' : 'Copy Join Link'}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Share the join link with family members on web or enter the invite code inside
                    the FamilyOS Android app to sync in real time.
                  </p>

                  {households.length > 1 && (
                    <div className="pt-1">
                      <label
                        htmlFor="switch-household-select"
                        className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                      >
                        Switch Household
                      </label>
                      <select
                        id="switch-household-select"
                        value={activeHousehold.id}
                        onChange={(e) => void onSelectHousehold(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      >
                        {households.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.inviteCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void onRefreshCloud()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Sync Now</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void onSeedCloud()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Seed Starter Templates</span>
                    </button>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={() => void onVerifySchema()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>Verify Schema</span>
                    </button>
                  </div>

                  {verification && (
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                      Schema v{verification.schema_version} · {verification.present_tables}/
                      {verification.expected_tables} tables · {verification.rls_enabled_tables} RLS
                      protected · {verification.realtime_tables_count} live realtime tables
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-3">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => setMode('join')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'join'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Join Android Household
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('create')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      mode === 'create'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Create New Household
                  </button>
                </div>

                {mode === 'join' ? (
                  <form onSubmit={handleJoinSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="join-invite-code"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                        >
                          Family Invite Code
                        </label>
                        <input
                          id="join-invite-code"
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                          placeholder="e.g. A1B2C3D4"
                          required
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-mono text-sm uppercase tracking-wider text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="join-member-role"
                          className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                        >
                          Role
                        </label>
                        <select
                          id="join-member-role"
                          value={memberRole}
                          onChange={(e) => setMemberRole(e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                        >
                          <option value="Parent">Parent</option>
                          <option value="Partner">Partner</option>
                          <option value="Teen">Teen</option>
                          <option value="Member">Member</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="join-display-name"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Your Display Name
                      </label>
                      <input
                        id="join-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Sarah"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={syncBusy || inviteCode.trim().length < 4}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${primaryBtn}`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>{syncBusy ? 'Joining...' : 'Join Household'}</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCreateSubmit} className="space-y-3">
                    <div>
                      <label
                        htmlFor="create-household-name"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Household Name
                      </label>
                      <input
                        id="create-household-name"
                        type="text"
                        value={newHouseholdName}
                        onChange={(e) => setNewHouseholdName(e.target.value)}
                        placeholder="Vance Family Home"
                        required
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="create-display-name"
                        className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                      >
                        Admin Display Name
                      </label>
                      <input
                        id="create-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Sarah"
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={syncBusy || !newHouseholdName.trim()}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 ${primaryBtn}`}
                    >
                      <Plus className="h-4 w-4" />
                      <span>{syncBusy ? 'Creating...' : 'Create Household & Generate Code'}</span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
