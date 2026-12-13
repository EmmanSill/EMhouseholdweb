import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const PENDING_JOIN_KEY = 'familyos_pending_invite_code_v1';

function isValidHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured = isValidHttpsUrl(rawUrl) && rawAnonKey.length > 20;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        flowType: 'pkce',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export function sanitizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
}

export function buildOAuthCallbackUrl(): string {
  return `${window.location.origin}/auth/callback`;
}

export function buildShareableJoinUrl(inviteCode: string): string {
  const clean = sanitizeInviteCode(inviteCode);
  return `${window.location.origin}/join/${encodeURIComponent(clean)}`;
}

export function extractInviteCodeFromLocation(): string | null {
  try {
    const pathMatch = window.location.pathname.match(/^\/join\/([A-Za-z0-9-]{4,16})\/?$/);
    if (pathMatch?.[1]) {
      return sanitizeInviteCode(pathMatch[1]);
    }
    const queryCode = new URLSearchParams(window.location.search).get('join');
    if (queryCode && queryCode.trim().length >= 4) {
      return sanitizeInviteCode(queryCode);
    }
    return null;
  } catch {
    return null;
  }
}

export function persistPendingInviteCode(code: string): void {
  const clean = sanitizeInviteCode(code);
  if (clean.length < 4) return;
  try {
    sessionStorage.setItem(PENDING_JOIN_KEY, clean);
  } catch {
    // Ignore restricted storage environments
  }
}

export function readPendingInviteCode(): string | null {
  try {
    const stored = sessionStorage.getItem(PENDING_JOIN_KEY);
    return stored && stored.length >= 4 ? sanitizeInviteCode(stored) : null;
  } catch {
    return null;
  }
}

export function clearPendingInviteCode(): void {
  try {
    sessionStorage.removeItem(PENDING_JOIN_KEY);
  } catch {
    // Ignore restricted storage environments
  }
}

export function cleanAppUrlAfterRouting(): void {
  try {
    const { pathname, search } = window.location;
    const isJoinPath = pathname.startsWith('/join/');
    const isCallbackPath = pathname === '/auth/callback';
    const hasJoinQuery = new URLSearchParams(search).has('join');
    if (isJoinPath || isCallbackPath || hasJoinQuery) {
      window.history.replaceState({}, document.title, '/');
    }
  } catch {
    // Ignore history API errors in sandboxed iframes
  }
}

export async function signInWithGoogleOAuth(): Promise<{ error?: string }> {
  if (!supabase) {
    return { error: 'Supabase environment variables are not configured yet.' };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: buildOAuthCallbackUrl(),
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    return { error: error.message };
  }
  return {};
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}
