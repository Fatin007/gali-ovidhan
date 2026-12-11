import type { ComponentRef, Ref } from "react";
import { Text, View } from "react-native";

type Props = { ref: Ref<ComponentRef<typeof View>>; word: string; tags: { label: string; filled: boolean }[]; meaning: string; example?: string };

/**
 * The image shared from a word page. Drawn off screen at a fixed 360dp width with px sizes
 * (not rem), so the picture looks the same whatever the user's font-size setting is.
 */
export function ShareCard({ ref, word, tags, meaning, example }: Props) {
  return (
    // Off screen and ignored by screen readers; collapsable={false} keeps a real native view on Android so it can be captured.
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={{ position: "absolute", left: -10000, top: 0, width: 360 }}>
      <View ref={ref} collapsable={false} className="bg-accent p-[16px]">
        <View className="gap-[14px] rounded-[22px] bg-bg px-[24px] pb-[24px] pt-[20px]">
          <Text className="font-bn-bold text-[38px] leading-[56px] text-text">{word}</Text>
          {tags.length > 0 && (
            <View className="flex-row flex-wrap gap-[6px]">
              {tags.map((t) => (
                <Text key={t.label} className={`overflow-hidden rounded-full border border-accent px-[10px] py-[2px] font-bn text-[13px] ${t.filled ? "bg-accent text-onAccent" : "text-accent"}`}>
                  {t.label}
                </Text>
              ))}
            </View>
          )}
          <View className="h-px bg-line" />
          <View className="gap-[4px]">
            <Text className="font-bn-bold text-[13px] text-accent">অর্থ</Text>
            <Text className="font-bn text-[20px] leading-[30px] text-text">{meaning}</Text>
          </View>
          {example && (
            <View className="flex-row gap-[10px] rounded-[14px] bg-input px-[14px] py-[12px]">
              <Text className="font-bn-bold text-[28px] leading-[30px] text-accent">“</Text>
              <Text className="flex-1 font-bn text-[16px] leading-[26px] text-sub">{example}</Text>
            </View>
          )}
        </View>
        <View className="flex-row items-center justify-between px-[8px] pt-[12px]">
          <View className="flex-row items-center gap-[8px]">
            <View className="h-[26px] items-center justify-center rounded-[8px] bg-bg px-[6px]">
              <Text className="font-bn-bold text-[12px] leading-[18px] text-accent">গালি</Text>
            </View>
            <Text className="font-bn-bold text-[16px] text-onAccent">গালি অভিধান</Text>
          </View>
          <Text className="font-bn text-[12px] text-onAccent">বাংলা গালি ও আঞ্চলিক শব্দ</Text>
        </View>
      </View>
    </View>
  );
}
