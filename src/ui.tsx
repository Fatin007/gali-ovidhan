import Ionicons from "@expo/vector-icons/Ionicons";
import { Link } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { findMatch } from "./search";
import { sup, useTheme } from "./theme";

export type Row = { id: number; word: string; sense: number | null; meaning: string };
export type IconName = ComponentProps<typeof Ionicons>["name"];

// Press feedback is opacity, not scale: it must not move the layout.

/** Text with the part matching `hl` (a search key) highlighted. */
export function Hl({ text, hl, className, lines }: { text: string; hl: string; className: string; lines?: number }) {
  const m = findMatch(text, hl);
  if (!m) return <Text className={className} numberOfLines={lines}>{text}</Text>;
  return (
    <Text className={className} numberOfLines={lines}>
      {text.slice(0, m[0])}<Text className="bg-hl">{text.slice(m[0], m[1])}</Text>{text.slice(m[1])}
    </Text>
  );
}

export function WordRow({ item, hl = "" }: { item: Row; hl?: string }) {
  const { c } = useTheme();
  return (
    <Link href={{ pathname: "/word/[id]", params: { id: item.id } }} asChild>
      <Pressable className="flex-row items-center border-b-hairline border-line py-2.5 pl-4 pr-2 active:bg-input"
        accessibilityRole="link" accessibilityLabel={`${item.word}: ${item.meaning}`}>
        <View className="flex-1">
          <Hl className="font-bn-bold text-18 text-text" text={item.word + sup(item.sense)} hl={hl} />
          <Hl className="font-bn text-14 text-sub" text={item.meaning} hl={hl} lines={1} />
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.line} importantForAccessibility="no" />
      </Pressable>
    </Link>
  );
}

/** Toggle chip; 36dp tall plus hitSlop gives a 48dp touch target. The icon is decorative (the label says it). */
export function Chip({ label, on, onPress, icon, a11y, expanded }:
  { label: string; on: boolean; onPress: () => void; icon?: IconName; a11y?: string; expanded?: boolean }) {
  const { c, fs } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={6}
      className={`min-h-9 flex-row items-center gap-1 self-start rounded-full border px-3 active:opacity-50 ${on ? "border-accent bg-accent" : "border-chip"}`}
      accessibilityRole="button" accessibilityState={{ selected: on, expanded }} accessibilityLabel={a11y ?? label}>
      {icon && <Ionicons name={icon} size={fs(16)} color={on ? c.onAccent : c.text} accessibilityElementsHidden importantForAccessibility="no" />}
      <Text className={`font-bn text-14 ${on ? "text-onAccent" : "text-text"}`}>{label}</Text>
    </Pressable>
  );
}

/** 44x44 icon button for the header bar. */
export function HeaderBtn({ icon, a11y, onPress, selected }: { icon: IconName; a11y: string; onPress: () => void; selected?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} className="h-11 w-11 items-center justify-center rounded-full active:bg-input"
      accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={selected === undefined ? undefined : { selected }}>
      <Ionicons name={icon} size={24} color={selected ? c.accent : c.text} />
    </Pressable>
  );
}

/** Tab screen: safe area on top and sides (the tab bar handles the bottom) and a large title. */
export function Screen({ title, subtitle, leading, right, children }:
  { title: string; subtitle?: string; leading?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["top", "left", "right"]}>
      <View className="min-h-14 flex-row items-center gap-3 pl-4 pr-2">
        {leading}
        <View className="flex-1">
          <Text className="font-bn-bold text-24 text-text" accessibilityRole="header">{title}</Text>
          {subtitle && <Text className="-mt-1 font-bn text-13 text-muted">{subtitle}</Text>}
        </View>
        {right}
      </View>
      {children}
    </SafeAreaView>
  );
}

/** Icon, title and hint, centered: the "nothing here yet" state of a list. */
export function Empty({ icon, title, hint, live }: { icon: IconName; title: string; hint: string; live?: boolean }) {
  const { c } = useTheme();
  return (
    <View className="flex-1 items-center justify-center gap-2 px-8 pb-16" accessibilityLiveRegion={live ? "polite" : undefined}>
      <View className="mb-2 h-20 w-20 items-center justify-center rounded-full bg-input">
        <Ionicons name={icon} size={36} color={c.muted} />
      </View>
      <Text className="text-center font-bn-bold text-17 text-text">{title}</Text>
      <Text className="text-center font-bn text-14 text-muted">{hint}</Text>
    </View>
  );
}

/** The app's "গালি" mark, as on the launcher icon and the share image. Decorative. */
export function LogoMark() {
  return (
    <View className="h-11 items-center justify-center rounded-xl bg-accent px-2" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text className="font-bn-bold text-[16px] leading-[24px] text-onAccent">গালি</Text>
    </View>
  );
}
