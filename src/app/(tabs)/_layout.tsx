import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { font, useTheme } from "../../theme";
import type { IconName } from "../../ui";

type IconProps = { color: ColorValue; focused: boolean; size: number };

/** Filled icon for the active tab, outline for the rest. */
function TabIcon({ name, color, focused, size }: IconProps & { name: string }) {
  // The tab bar only ever passes our own string tints (c.accent / c.muted).
  return <Ionicons name={(focused ? name : `${name}-outline`) as IconName} color={color as string} size={size} />;
}

export default function TabLayout() {
  const { c } = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false, // each tab draws its own title inside a SafeAreaView (ui.tsx Screen)
      tabBarActiveTintColor: c.accent,
      tabBarInactiveTintColor: c.muted,
      tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line },
      tabBarLabelStyle: { fontFamily: font.regular, fontSize: 12 },
    }}>
      <Tabs.Screen name="index" options={{ title: "হোম", tabBarIcon: (p) => <TabIcon name="home" {...p} /> }} />
      <Tabs.Screen name="recent" options={{ title: "সাম্প্রতিক", tabBarIcon: (p) => <TabIcon name="time" {...p} /> }} />
      <Tabs.Screen name="bookmarks" options={{ title: "বুকমার্ক", tabBarIcon: (p) => <TabIcon name="bookmark" {...p} /> }} />
      <Tabs.Screen name="settings" options={{ title: "সেটিংস", tabBarIcon: (p) => <TabIcon name="settings" {...p} /> }} />
    </Tabs>
  );
}
