import { Tabs } from 'expo-router';
import { BottomTabBar } from 'expo-router/tabs';
import { View } from 'react-native';
import type { ColorValue } from 'react-native';
import { haptics } from '../../src/ui/haptics';
import { TAB_ICONS } from '../../src/ui/icons';
import { LiveSessionBar } from '../../src/ui/session/LiveSessionBar';
import { TabIcon } from '../../src/ui/TabIcon';
import { color } from '../../src/ui/theme';
import { useSport } from '../../src/ui/useSport';

const tab = (title: string, icon: keyof typeof TAB_ICONS) => ({
  title,
  tabBarIcon: ({ color: c, focused }: { color: ColorValue; focused: boolean }) => <TabIcon tab={icon} focused={focused} color={c} />,
});

/** Tabs are peers: no transition animation (default). */
export default function TabsLayout() {
  // The middle tab is the sport's block: "Camp" (date-driven sports) or "Season" (season sports), Part 4.
  const { v } = useSport();
  return (
    <Tabs
      // FormX's live session bar rides just above the tab bar on every tab.
      tabBar={(props) => (<View><LiveSessionBar /><BottomTabBar {...props} /></View>)}
      // A light tick when switching tabs — not when re-tapping the current one.
      screenListeners={({ navigation }) => ({ tabPress: () => { if (!navigation.isFocused()) haptics.tab(); } })}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textFaint,
        tabBarStyle: { backgroundColor: color.bg, borderTopColor: color.border },
        sceneStyle: { backgroundColor: color.bg },
      }}
    >
      <Tabs.Screen name="today" options={tab('Today', 'today')} />
      <Tabs.Screen name="week" options={tab('Week', 'week')} />
      <Tabs.Screen name="camp" options={tab(v.block, 'camp')} />
      <Tabs.Screen name="fuel" options={tab('Fuel', 'fuel')} />
      <Tabs.Screen name="log" options={tab('Log', 'log')} />
    </Tabs>
  );
}
