import type { SFSymbol } from 'expo-symbols';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { haptics } from '../../src/ui/haptics';
import { Icon } from '../../src/ui/Icon';
import { color } from '../../src/ui/theme';

const tab = (title: string, icon: SFSymbol) => ({
  title,
  tabBarIcon: ({ color: c }: { color: ColorValue }) => <Icon name={icon} size={22} color={c} />,
});

/** Tabs are peers: no transition animation (default). */
export default function TabsLayout() {
  return (
    <Tabs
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
      <Tabs.Screen name="today" options={tab('Today', 'flame.fill')} />
      <Tabs.Screen name="week" options={tab('Week', 'calendar')} />
      <Tabs.Screen name="camp" options={tab('Camp', 'flag.checkered')} />
      <Tabs.Screen name="fuel" options={tab('Fuel', 'fork.knife')} />
      <Tabs.Screen name="log" options={tab('Log', 'list.bullet.rectangle')} />
    </Tabs>
  );
}
