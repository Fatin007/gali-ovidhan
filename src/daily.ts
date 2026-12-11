import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { settings, usePref } from "./prefs";

// Local calendar day, so the word changes at the user's midnight, not UTC's.
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
/** Same word for everyone on a given day; the prime spreads consecutive days across the whole book. */
export const dailyId = (count: number, d = new Date()) => 1 + ((dayNumber(d) * 7919) % count);

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export const useNotifyOn = () => usePref("dailyNotify", "0") === "1";

/** Turns the 9 AM reminder on or off. Returns the resulting state (off if permission was refused). */
export async function setDailyNotify(on: boolean): Promise<boolean> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  settings.set("dailyNotify", "0");
  if (!on) return false;
  // Android 13+ shows the permission prompt only once a channel exists.
  if (Platform.OS === "android")
    // eslint-disable-next-line import/namespace -- AndroidImportance comes through an `export *` the lint plugin can't follow; tsc checks it
    await Notifications.setNotificationChannelAsync("daily", { name: "আজকের শব্দ", importance: Notifications.AndroidImportance.DEFAULT });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return false;
  // No word in the text: many entries are explicit and this shows on the lock screen. The tap opens the day's word.
  await Notifications.scheduleNotificationAsync({
    content: { title: "আজকের শব্দ", body: "আজকের শব্দটি দেখতে ট্যাপ করুন", data: { daily: true } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 9, minute: 0, channelId: "daily" },
  });
  settings.set("dailyNotify", "1");
  return true;
}
