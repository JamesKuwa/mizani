import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Display, PillButton, Txt } from '../components/ui';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors } from '../theme';

/** Landing route for ke.mizani.app://login-callback (Google and email magic links). */
export default function LoginCallback() {
  const auth = useAuth();
  const url = Linking.useLinkingURL();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    const target = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : url;
    if (!target || done.current) return;
    done.current = true;
    const leave = () => (router.canGoBack() ? router.back() : router.replace('/me'));
    auth
      .handleAuthUrl(target)
      .then(leave)
      .catch(async (e) => {
        // The Google flow can deliver the same link twice (auth session + deep link): if we are
        // already signed in, the second exchange failing is harmless.
        const { data } = await supabase.auth.getSession();
        if (data.session) leave();
        else setError((e as Error).message);
      });
  }, [url, auth]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 }}>
      {error ? (
        <>
          <Display size={30} style={{ textAlign: 'center' }}>
            That link didn’t work.
          </Display>
          <Txt color={colors.ink2} style={{ textAlign: 'center' }}>
            {error} Sign-in links work once and expire after an hour. Open the newest one on this phone.
          </Txt>
          <PillButton title="Back to sign in" variant="primary" onPress={() => router.replace('/me')} />
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={colors.primary} />
          <Txt w="medium">Signing you in…</Txt>
        </>
      )}
    </View>
  );
}
