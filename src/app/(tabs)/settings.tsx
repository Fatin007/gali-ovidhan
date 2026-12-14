import Ionicons from "@expo/vector-icons/Ionicons";
import Constants from "expo-constants";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { setDailyNotify, useNotifyOn } from "../../daily";
import { clearFavorites, clearHistory, settings, usePref } from "../../prefs";
import { ACCENTS, bnDigits, MODES, useTheme, type Accent } from "../../theme";
import { confirmDelete, toast } from "../../toast";
import { Chip, Screen, type IconName } from "../../ui";

const SIZES = [["0.9", "ছোট"], ["1", "স্বাভাবিক"], ["1.2", "বড়"], ["1.4", "আরও বড়"]];

/** A titled, rounded group of settings. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <Text className="px-1 font-bn-bold text-14 text-muted" accessibilityRole="header">{title}</Text>
      <View className="gap-3 rounded-2xl bg-input p-4">{children}</View>
    </View>
  );
}

const Divider = () => <View className="border-b-hairline border-line" />;

function SwitchRow({ icon, label, value, onChange }: { icon: IconName; label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <View className="min-h-12 flex-row items-center gap-3">
      <Ionicons name={icon} size={20} color={c.muted} importantForAccessibility="no" />
      <Text className="flex-1 font-bn text-16 text-text">{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent }} thumbColor={value ? "#ffffff" : undefined} accessibilityLabel={label} />
    </View>
  );
}

/** Tappable row; `danger` for destructive actions. Disabled rows are dimmed and skipped by screen readers' actions. */
function ActionRow({ icon, label, value, onPress, danger, disabled }:
  { icon: IconName; label: string; value?: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }}
      className={`min-h-12 flex-row items-center gap-3 active:opacity-50 ${disabled ? "opacity-40" : ""}`}>
      <Ionicons name={icon} size={20} color={danger ? c.danger : c.muted} importantForAccessibility="no" />
      <Text className={`flex-1 font-bn text-16 ${danger ? "text-danger" : "text-text"}`}>{label}</Text>
      {value !== undefined && <Text className="font-bn text-14 text-muted">{value}</Text>}
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-10 flex-row items-center justify-between gap-3">
      <Text className="font-bn text-16 text-text">{label}</Text>
      <Text className="font-bn text-14 text-muted">{value}</Text>
    </View>
  );
}

export default function Settings() {
  const db = useSQLiteContext();
  const { c, dark } = useTheme();
  const theme = usePref("theme", "system");
  const accent = usePref("accent", "crimson");
  const size = usePref("fontScale", "1");
  const showExamples = usePref("showExamples", "1") === "1";
  const history = JSON.parse(usePref("history", "[]")).length as number;
  const favorites = JSON.parse(usePref("favorites", "[]")).length as number;
  const notify = useNotifyOn();
  const [total, setTotal] = useState(0);

  useEffect(() => { db.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM entries").then((r) => setTotal(r?.n ?? 0)); }, [db]);

  const toggleNotify = async (on: boolean) => {
    const result = await setDailyNotify(on);
    if (on) toast(result ? "প্রতিদিন সকাল ৯টায় মনে করিয়ে দেওয়া হবে" : "নোটিফিকেশনের অনুমতি পাওয়া যায়নি", result ? "notifications" : "alert-circle");
  };

  return (
    <Screen title="সেটিংস">
      <ScrollView contentContainerClassName="w-full max-w-[680px] self-center gap-6 px-4 pb-8 pt-2">
        <Section title="থিম">
          <View className="flex-row flex-wrap gap-2">
            {MODES.map(([v, l]) => <Chip key={v} label={l} on={theme === v} onPress={() => settings.set("theme", v)} />)}
          </View>
          <Divider />
          <Text className="font-bn text-14 text-sub">রঙের ধরন</Text>
          <View className="flex-row flex-wrap gap-4">
            {(Object.keys(ACCENTS) as Accent[]).map((k) => {
              const on = accent === k;
              const color = ACCENTS[k].c[dark ? 1 : 0];
              return (
                <Pressable key={k} onPress={() => settings.set("accent", k)} className="items-center gap-1 active:opacity-60"
                  accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${ACCENTS[k].name} রং`}>
                  {/* 44dp swatch; a ring in the text color marks the selected one, not color alone */}
                  <View className={`h-11 w-11 items-center justify-center rounded-full ${on ? "border-2 border-text" : ""}`}>
                    <View className="h-9 w-9 items-center justify-center rounded-full" style={{ backgroundColor: color }}>
                      {on && <Ionicons name="checkmark" size={20} color={c.onAccent} />}
                    </View>
                  </View>
                  <Text className={`font-bn text-12 ${on ? "text-text" : "text-muted"}`}>{ACCENTS[k].name}</Text>
                </Pressable>
              );
            })}
          </View>
        </Section>

        <Section title="লেখার আকার">
          <View className="flex-row flex-wrap gap-2">{SIZES.map(([v, l]) => <Chip key={v} label={l} on={size === v} onPress={() => settings.set("fontScale", v)} />)}</View>
          <Text className="font-bn text-16 text-sub">নমুনা: লেখা এই আকারে দেখাবে</Text>
        </Section>

        <Section title="পড়া ও নোটিফিকেশন">
          <SwitchRow icon="chatbox-ellipses-outline" label="উদাহরণ বাক্য দেখান" value={showExamples} onChange={(v) => settings.set("showExamples", v ? "1" : "0")} />
          <Divider />
          <SwitchRow icon="notifications-outline" label="প্রতিদিন সকাল ৯টায় আজকের শব্দ" value={notify} onChange={toggleNotify} />
        </Section>

        <Section title="আপনার তথ্য">
          <ActionRow icon="time-outline" label="সাম্প্রতিক তালিকা মুছুন" value={bnDigits(history)} danger disabled={history === 0}
            onPress={() => confirmDelete("সাম্প্রতিক তালিকা মুছবেন?", `দেখা ${bnDigits(history)}টি শব্দের তালিকা মুছে যাবে। বুকমার্ক থাকবে।`, "মুছুন",
              () => { clearHistory(); toast("সাম্প্রতিক তালিকা মুছে ফেলা হয়েছে", "trash"); })} />
          <Divider />
          <ActionRow icon="bookmark-outline" label="সব বুকমার্ক মুছুন" value={bnDigits(favorites)} danger disabled={favorites === 0}
            onPress={() => confirmDelete("সব বুকমার্ক মুছবেন?", `সেভ করা ${bnDigits(favorites)}টি শব্দ মুছে যাবে। এটি ফেরানো যাবে না।`, "সব মুছুন",
              () => { clearFavorites(); toast("সব বুকমার্ক মুছে ফেলা হয়েছে", "trash"); })} />
          <Text className="font-bn text-13 text-muted">বুকমার্ক আর সাম্প্রতিক তালিকা শুধু এই ফোনেই থাকে, কোথাও পাঠানো হয় না।</Text>
        </Section>

        <Section title="অ্যাপ সম্পর্কে">
          <InfoRow label="সংস্করণ" value={(Constants.expoConfig?.version ?? "").replace(/\d/g, (d) => bnDigits(+d))} />
          <Divider />
          <InfoRow label="মোট শব্দ" value={bnDigits(total)} />
          <Divider />
          <Text className="font-bn text-14 leading-22 text-sub">
            আবদুল মান্নান স্বপন সংকলিত “গালি অভিধান” বই অবলম্বনে। অভিধান সম্পূর্ণ অফলাইন, কোনো বিজ্ঞাপন নেই।
          </Text>
        </Section>
      </ScrollView>
    </Screen>
  );
}
