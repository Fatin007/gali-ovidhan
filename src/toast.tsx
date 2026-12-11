import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Animated, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "./theme";
import type { IconName } from "./ui";

type Toast = { id: number; text: string; icon: IconName };
let current: Toast | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Short confirmation at the bottom of the screen, also read out by screen readers. */
export function toast(text: string, icon: IconName = "checkmark-circle") {
  current = { id: Date.now(), text, icon };
  emit();
  AccessibilityInfo.announceForAccessibility(text);
}

type Confirm = { title: string; message: string; action: string; onConfirm: () => void };
let pending: Confirm | null = null;

/** Asks before a destructive action, in a dialog that follows the app theme. Back / tapping outside cancels. */
export function confirmDelete(title: string, message: string, action: string, onConfirm: () => void) {
  pending = { title, message, action, onConfirm };
  emit();
}

function ConfirmDialog() {
  const p = useSyncExternalStore(subscribe, () => pending);
  const close = () => { pending = null; emit(); };
  return (
    <Modal visible={p !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <Pressable className="flex-1 items-center justify-center bg-black/50 p-6" onPress={close} accessibilityLabel="বাতিল">
        {p && (
          // Inner Pressable swallows taps so only the backdrop cancels.
          <Pressable className="w-full max-w-[400px] gap-3 rounded-3xl border border-line bg-bg p-6" accessibilityViewIsModal onPress={() => {}}>
            <Text className="font-bn-bold text-19 text-text" accessibilityRole="header">{p.title}</Text>
            <Text className="font-bn text-15 leading-22 text-sub">{p.message}</Text>
            <View className="mt-2 flex-row gap-3">
              <Pressable onPress={close} accessibilityRole="button"
                className="min-h-12 flex-1 items-center justify-center rounded-xl border border-chip active:bg-input">
                <Text className="font-bn-bold text-15 text-text">বাতিল</Text>
              </Pressable>
              <Pressable onPress={() => { close(); p.onConfirm(); }} accessibilityRole="button"
                className="min-h-12 flex-1 items-center justify-center rounded-xl bg-danger active:opacity-80">
                <Text className="font-bn-bold text-15 text-onAccent">{p.action}</Text>
              </Pressable>
            </View>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

/** Renders the latest toast and any pending confirmation; mount once at the root. */
export function Toaster() {
  const t = useSyncExternalStore(subscribe, () => current);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!t) return;
    opacity.setValue(0);
    // Fade only (no slide): fine with reduced-motion settings too.
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 150, useNativeDriver: true }).start(() => {
        if (current?.id === t.id) { current = null; emit(); }
      });
    }, 2200);
    return () => clearTimeout(timer);
  }, [t, opacity]);

  return (
    <>
      <ConfirmDialog />
      {t && (
        // Sits above the tab bar; pointerEvents none so it never blocks taps.
        <Animated.View pointerEvents="none" style={{ opacity, position: "absolute", left: 16, right: 16, bottom: insets.bottom + 72, alignItems: "center" }}>
          <View className="flex-row items-center gap-2 rounded-full bg-text px-4 py-2.5 shadow-lg">
            <Ionicons name={t.icon} size={18} color={c.bg} />
            <Text className="font-bn text-14 text-bg">{t.text}</Text>
          </View>
        </Animated.View>
      )}
    </>
  );
}
