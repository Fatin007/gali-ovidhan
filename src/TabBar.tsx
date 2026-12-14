import Ionicons from "@expo/vector-icons/Ionicons";
import { router, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";
import type { IconName } from "./ui";

export const TABS = [
  { name: "index", href: "/", title: "হোম", icon: "home" },
  { name: "inbox", href: "/inbox", title: "Gali De", icon: "chatbubbles" },
  { name: "recent", href: "/recent", title: "সাম্প্রতিক", icon: "time" },
  { name: "bookmarks", href: "/bookmarks", title: "বুকমার্ক", icon: "bookmark" },
  { name: "settings", href: "/settings", title: "সেটিংস", icon: "settings" },
] as const;
export type TabName = (typeof TABS)[number]["name"];

/** The bottom menu's look; AppTabBar below places it. */
export function TabBar({ active, onPress }: { active: TabName | null; onPress: (tab: (typeof TABS)[number]) => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-row border-t-hairline border-line bg-bg" style={{ paddingBottom: insets.bottom }} accessibilityRole="tablist">
      {TABS.map((t) => {
        const on = t.name === active;
        return (
          <Pressable key={t.name} onPress={() => onPress(t)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.title}
            className="min-h-14 flex-1 items-center justify-center gap-0.5 pt-1.5 active:opacity-60">
            <Ionicons name={(on ? t.icon : `${t.icon}-outline`) as IconName} size={24} color={on ? c.accent : c.muted} />
            <Text className={`font-bn text-12 ${on ? "text-accent" : "text-muted"}`}>{t.title}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The one menu under every screen, outside the navigators so it stays still during page transitions. */
export function AppTabBar() {
  const path = usePathname();
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (keyboard) return null; // like the stock tab bar, don't ride up on the keyboard
  const active = TABS.find((t) => t.href === path)?.name ?? null; // null on a word page
  return (
    <TabBar active={active} onPress={(t) => {
      if (router.canDismiss()) router.dismissTo(t.href); // close word pages, then switch tab
      else router.navigate(t.href);
    }} />
  );
}
