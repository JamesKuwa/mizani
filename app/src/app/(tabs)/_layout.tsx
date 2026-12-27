import { Tabs } from 'expo-router/js-tabs';
import React from 'react';
import { TabBar } from '../../components/TabBar';
import { colors } from '../../theme';

/** Browsing needs no account; booking and the wallet ask for sign-in when needed. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg }, animation: 'shift' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="drop" />
      <Tabs.Screen name="wallet" />
      <Tabs.Screen name="me" />
    </Tabs>
  );
}
