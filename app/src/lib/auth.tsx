import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { AUTH_CALLBACK_PATH, AUTH_REDIRECT } from '../config';
import { friendlyError, hasSupabase, supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

/**
 * Sign-in is optional: anyone can browse. Booking needs an account (Google or an email
 * magic link, as in the Flutter app and the web). The phone number is taken at checkout.
 * Both flows return to ke.mizani.app://login-callback (add it to Supabase Auth → Redirect URLs).
 */
type Status = 'loading' | 'signedOut' | 'signedIn';
type AuthCtx = {
  status: Status;
  session: Session | null;
  email: string | null;
  name: string | null;
  sendMagicLink: (email: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  handleAuthUrl: (url: string) => Promise<'signedIn' | 'none'>;
  signOut: () => Promise<void>;
};
const Ctx = createContext<AuthCtx | null>(null);

/** In a release build this is exactly ke.mizani.app://login-callback. */
export const authRedirectUrl = () => (Platform.OS === 'web' ? Linking.createURL(AUTH_CALLBACK_PATH) : AUTH_REDIRECT);

function parseAuthParams(url: string) {
  const out: Record<string, string> = {};
  const grab = (s: string) =>
    s.split('&').forEach((kv) => {
      const [k, v] = kv.split('=');
      if (k) out[decodeURIComponent(k)] = decodeURIComponent((v ?? '').replace(/\+/g, ' '));
    });
  const hashIdx = url.indexOf('#');
  const qIdx = url.indexOf('?');
  if (qIdx >= 0) grab(url.slice(qIdx + 1, hashIdx > qIdx ? hashIdx : undefined));
  if (hashIdx >= 0) grab(url.slice(hashIdx + 1));
  return out;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setStatus(data.session ? 'signedIn' : 'signedOut');
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      if (!mounted) return;
      setSession(s);
      setStatus(s ? 'signedIn' : 'signedOut');
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleAuthUrl = useCallback(async (url: string): Promise<'signedIn' | 'none'> => {
    const p = parseAuthParams(url);
    if (p.error_description || p.error) throw new Error(p.error_description || p.error);
    if (p.code) {
      const { error } = await supabase.auth.exchangeCodeForSession(p.code);
      if (error) throw new Error(friendlyError(error));
      return 'signedIn';
    }
    if (p.access_token && p.refresh_token) {
      const { error } = await supabase.auth.setSession({ access_token: p.access_token, refresh_token: p.refresh_token });
      if (error) throw new Error(friendlyError(error));
      return 'signedIn';
    }
    return 'none';
  }, []);

  const value = useMemo<AuthCtx>(() => {
    const guard = () => {
      if (!hasSupabase) throw new Error('This build was made without the Supabase key.');
    };
    const meta = (session?.user.user_metadata ?? {}) as { full_name?: string; name?: string };
    return {
      status,
      session,
      email: session?.user.email ?? null,
      name: meta.full_name ?? meta.name ?? null,
      sendMagicLink: async (email: string) => {
        guard();
        const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: authRedirectUrl() } });
        if (error) throw new Error(friendlyError(error));
      },
      signInWithGoogle: async () => {
        guard();
        const redirectTo = authRedirectUrl();
        const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
        if (error) throw new Error(friendlyError(error));
        if (Platform.OS === 'web') {
          window.location.assign(data.url);
          return;
        }
        const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
        if (res.type !== 'success') throw new Error('Google sign-in was cancelled.');
        await handleAuthUrl(res.url);
      },
      handleAuthUrl,
      signOut: async () => {
        await supabase.auth.signOut();
      },
    };
  }, [status, session, handleAuthUrl]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
