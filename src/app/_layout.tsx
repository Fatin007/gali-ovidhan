import "../../global.css";
import { NotoSansBengali_400Regular } from "@expo-google-fonts/noto-sans-bengali/400Regular";
import { NotoSansBengali_700Bold } from "@expo-google-fonts/noto-sans-bengali/700Bold";
import { useFonts } from "expo-font";
import * as Notifications from "expo-notifications";
import { router, Stack } from "expo-router";
import { rem } from "nativewind";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { Suspense, useEffect, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { dailyId } from "../daily";
import { settings, usePref } from "../prefs";
import { font, useTheme } from "../theme";
import { AppTabBar } from "../TabBar";
import { Toaster } from "../toast";

/** Opens today's word when the user taps the daily reminder (also on a cold start from the notification). */
function DailyTap() {
  const db = useSQLiteContext();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    const data = response.notification.request.content.data;
    if (data?.type === "anon") { // "new anonymous message" push from the web API
      Notifications.clearLastNotificationResponseAsync();
      router.navigate("/inbox");
      return;
    }
    if (!data?.daily) return;
    Notifications.clearLastNotificationResponseAsync(); // so it doesn't reopen on the next launch
    db.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM entries").then((r) => {
      if (r) router.push({ pathname: "/word/[id]", params: { id: dailyId(r.n) } });
    });
  }, [response, db]);
  return null;
}

/** First-launch 18+ confirmation; the answer "yes" is remembered, "no" never is. */
function AgeGate() {
  const [refused, setRefused] = useState(false);
  return (
    <SafeAreaView className="flex-1 justify-center gap-4 bg-bg p-7">
      <View className="mb-2 h-16 w-16 items-center justify-center rounded-2xl bg-card">
        <Text className="font-bn-bold text-22 text-cardLabel">১৮+</Text>
      </View>
      <Text className="font-bn-bold text-24 text-text">শুধু প্রাপ্তবয়স্কদের জন্য</Text>
      <Text className="font-bn text-16 leading-26 text-sub">
        এই অভিধানে অশ্লীল ও আপত্তিকর শব্দ, যৌন বিষয় এবং গালিগালাজ আছে। এটি বাংলা ভাষা ও লোকসংস্কৃতি বোঝার জন্য সংকলিত।
      </Text>
      {refused ? (
        <Text className="font-bn text-16 text-sub">দুঃখিত, এই অ্যাপ ১৮ বছরের কম বয়সীদের জন্য নয়।</Text>
      ) : (
        <>
          <Text className="mt-2 font-bn-bold text-16 text-text">আপনার বয়স কি ১৮ বা তার বেশি?</Text>
          <Pressable className="min-h-12 items-center justify-center rounded-xl bg-accent active:opacity-80" onPress={() => settings.set("ageOk", "1")} accessibilityRole="button">
            <Text className="font-bn-bold text-16 text-onAccent">হ্যাঁ, আমার বয়স ১৮+</Text>
          </Pressable>
          <Pressable className="min-h-12 items-center justify-center rounded-xl border border-chip active:bg-input" accessibilityRole="button"
            onPress={() => { setRefused(true); if (Platform.OS === "android") BackHandler.exitApp(); }}>
            <Text className="font-bn-bold text-16 text-text">না</Text>
          </Pressable>
        </>
      )}
    </SafeAreaView>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({ NotoSansBengali_400Regular, NotoSansBengali_700Bold });
  const ageOk = usePref("ageOk", "0") === "1";
  const { c, dark, scale, vars } = useTheme();
  useEffect(() => { rem.set(16 * scale); }, [scale]); // text-* classes are in rem (tailwind.config.js)
  if (!loaded && !error) return null; // splash screen stays up until fonts load

  return (
    <View className="flex-1" style={vars}>
      <StatusBar style={dark ? "light" : "dark"} />
      {!ageOk ? <AgeGate /> : (
        <Suspense fallback={<ActivityIndicator style={{ flex: 1, backgroundColor: c.bg }} />}>
          {/* forceOverwrite: the dictionary is read-only, so each app update must replace the old copy.
              User data (favorites, settings) lives in a separate kv-store file, see prefs.ts. */}
          <SQLiteProvider databaseName="gali.db" assetSource={{ assetId: require("../../assets/gali.db"), forceOverwrite: true }} useSuspense>
            <Stack screenOptions={{
              headerTitleStyle: { fontFamily: font.bold },
              headerStyle: { backgroundColor: c.bg },
              headerTintColor: c.text,
              contentStyle: { backgroundColor: c.bg },
              animation: "ios_from_right", // slide in from the right (Android's default is a zoom)
            }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Gali de" }} />
              <Stack.Screen name="word/[id]" options={{ title: "" }} />
              <Stack.Screen name="anon/[id]" options={{ title: "Message" }} />
            </Stack>
            <AppTabBar />
            <DailyTap />
          </SQLiteProvider>
        </Suspense>
      )}
      <Toaster />
    </View>
  );
}
