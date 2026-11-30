import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { c } from '../../lib/theme';

const icon = (glyph: string) => ({ focused }: { focused: boolean }) => (
  <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.5 }}>{glyph}</Text>
);

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerStyle: { backgroundColor: c.bg }, headerShadowVisible: false, headerTitleStyle: { color: c.ink }, tabBarActiveTintColor: c.brand, tabBarStyle: { backgroundColor: c.card, borderTopColor: c.line } }}>
      <Tabs.Screen name="index" options={{ title: 'Kasir', tabBarIcon: icon('🛒') }} />
      <Tabs.Screen name="riwayat" options={{ title: 'Riwayat', tabBarIcon: icon('🧾') }} />
      <Tabs.Screen name="pengaturan" options={{ title: 'Pengaturan', tabBarIcon: icon('⚙️') }} />
    </Tabs>
  );
}
