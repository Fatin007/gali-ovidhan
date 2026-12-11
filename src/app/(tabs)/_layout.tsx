import { Tabs } from "expo-router";
import { TABS } from "../../TabBar";

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }} // each tab draws its own title inside a SafeAreaView (ui.tsx Screen)
      tabBar={() => null}> {/* the menu is drawn once under every screen, see AppTabBar in TabBar.tsx */}
      {TABS.map((t) => <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />)}
    </Tabs>
  );
}
