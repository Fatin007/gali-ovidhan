import Ionicons from "@expo/vector-icons/Ionicons";
import { FlashList, type FlashListRef } from "@shopify/flash-list";
import { Link, router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { type ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { dailyId, setDailyNotify, useNotifyOn } from "../../daily";
import { settings, usePref } from "../../prefs";
import { buildSearch, NO_FILTER, type Filter } from "../../search";
import { bnDigits, sup, useTheme } from "../../theme";
import { toast } from "../../toast";
import { Chip, Empty, LogoMark, Screen, WordRow, type IconName, type Row } from "../../ui";

type Code = { code: string; name: string; kind: string };

const POS = ["বি.", "বিণ.", "ক্রি.", "অব্য."];
const LIMIT = 200; // search SQL's LIMIT
const STRIP_H = 56; // height of the letter strip; also how far a letter jump leaves room for it

/** Alphabet chips; the letter of the rows on screen is filled. */
function Letters({ letters, active, onPick }: { letters: [string, number][]; active: string; onPick: (index: number) => void }) {
  return (
    <ScrollView horizontal contentContainerClassName="items-center gap-1.5 px-3" style={{ height: STRIP_H }}
      keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
      {letters.map(([l, i]) => (
        <Pressable key={l} onPress={() => onPick(i)} accessibilityRole="button" accessibilityLabel={`${l} দিয়ে শুরু`} accessibilityState={{ selected: l === active }}
          className={`h-10 min-w-10 items-center justify-center rounded-full px-2 active:opacity-60 ${l === active ? "bg-accent" : "bg-input"}`}>
          <Text className={`font-bn-bold text-16 ${l === active ? "text-onAccent" : "text-text"}`}>{l}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

/** Square-ish shortcut tile under the daily word. */
function Tile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      className="min-h-[84px] flex-1 justify-between gap-2 rounded-2xl bg-input p-3 active:opacity-60">
      <View className="h-9 w-9 items-center justify-center rounded-full bg-bg">
        <Ionicons name={icon} size={20} color={c.accent} />
      </View>
      <Text className="font-bn-bold text-14 text-text" numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export default function Home() {
  const db = useSQLiteContext();
  const { c, fs } = useTheme();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(NO_FILTER);
  const [showFilters, setShowFilters] = useState(false);
  const myDistrict = usePref("myDistrict", "");
  const notify = useNotifyOn();
  const [rows, setRows] = useState<Row[]>([]);
  const [hl, setHl] = useState("");
  const [codes, setCodes] = useState<Code[]>([]);
  const [daily, setDaily] = useState<Row | null>(null);
  const [total, setTotal] = useState(0);
  const [active, setActive] = useState("");
  const [headerH, setHeaderH] = useState(0);
  const [pastHeader, setPastHeader] = useState(false);
  const saved = JSON.parse(usePref("favorites", "[]")).length as number;
  const latest = useRef(0);
  const list = useRef<FlashListRef<Row>>(null);
  const pinned = useRef(false); // after a letter jump, keep that letter lit until the user scrolls
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    db.getAllAsync<Code>("SELECT code, name, kind FROM codes").then(setCodes);
    db.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM entries").then((r) => {
      if (!r) return;
      setTotal(r.n);
      db.getFirstAsync<Row>("SELECT id, word, sense, meaning FROM entries WHERE id = ?", dailyId(r.n)).then(setDaily);
    });
  }, [db]);

  useEffect(() => {
    const run = ++latest.current;
    const timer = setTimeout(async () => {
      const search = buildSearch(query.trim(), filter);
      const result = await db.getAllAsync<Row>(search.sql, search.params);
      if (run !== latest.current) return; // a newer keystroke already started another search
      setRows(result);
      setHl(search.key);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }, query ? 150 : 0);
    return () => clearTimeout(timer);
  }, [db, query, filter]);

  const name = (code: string) => codes.find((x) => x.code === code)?.name ?? code;
  const browsing = query.trim() === "";
  const filtered = filter.region !== "" || filter.pos !== "";

  // First row for each initial letter; the book (and so the browse list) is in alphabetical order.
  const letters = useMemo(() => {
    if (!browsing) return [];
    const first = new Map<string, number>();
    rows.forEach((r, i) => { if (!first.has(r.word[0])) first.set(r.word[0], i); });
    return [...first];
  }, [rows, browsing]);

  const toggle = (key: keyof Filter, value: string) => setFilter((f) => ({ ...f, [key]: f[key] === value ? "" : value }));
  const random = async () => {
    const r = await db.getFirstAsync<{ id: number }>("SELECT id FROM entries ORDER BY random() LIMIT 1");
    if (r) router.push({ pathname: "/word/[id]", params: { id: r.id } });
  };

  const showHeader = browsing && !filtered && daily !== null;
  // Letter of the top row on screen, for the strip's highlight.
  const onViewable = useCallback(({ viewableItems }: { viewableItems: { item: Row; index: number | null }[] }) => {
    if (pinned.current) return;
    const l = list.current;
    // With the header, the strip floats over the list: a row wholly under it still counts as viewable, so skip it.
    const hidden = (i: number | null) => {
      const r = showHeader && l && i !== null ? l.getLayout(i) : undefined;
      return !!r && l!.getFirstItemOffset() + r.y + r.height <= l!.getAbsoluteLastScrollOffset() + STRIP_H;
    };
    const top = viewableItems.find((v) => !hidden(v.index))?.item.word[0];
    if (top) setActive(top);
  }, [showHeader]);
  const jump = async (index: number) => {
    pinned.current = true;
    setActive(rows[index].word[0]);
    await list.current?.scrollToIndex({ index, animated: false, viewOffset: showHeader ? -STRIP_H : 0 }); // FlashList v2 adds viewOffset (FlatList subtracts it)
  };
  const toggleNotify = async () => {
    const on = await setDailyNotify(!notify);
    if (!notify) toast(on ? "প্রতিদিন সকাল ৯টায় মনে করিয়ে দেওয়া হবে" : "নোটিফিকেশনের অনুমতি পাওয়া যায়নি", on ? "notifications" : "alert-circle");
  };

  const count = rows.length >= LIMIT ? `${bnDigits(LIMIT)}+` : bnDigits(rows.length);

  return (
    <Screen title="গালি অভিধান" subtitle={total ? `${bnDigits(total)}টি আঞ্চলিক শব্দ` : undefined} leading={<LogoMark />}>
      <View className="mx-3 mb-2 mt-1 min-h-[52px] flex-row items-center gap-1.5 rounded-full border border-line bg-input pl-4">
        <Ionicons name="search" size={20} color={c.muted} importantForAccessibility="no" />
        <TextInput
          ref={input}
          className="flex-1 py-2.5 font-bn text-16 text-text"
          value={query}
          onChangeText={setQuery}
          placeholder="শব্দ বা অর্থ লিখুন… (Banglish-ও চলবে)"
          placeholderTextColor={c.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          onSubmitEditing={Keyboard.dismiss}
          accessibilityLabel="শব্দ খুঁজুন"
        />
        {query !== "" && (
          <Pressable onPress={() => { setQuery(""); input.current?.focus(); }} className="h-12 w-11 items-center justify-center" accessibilityRole="button" accessibilityLabel="লেখা মুছুন">
            <Ionicons name="close-circle" size={20} color={c.muted} />
          </Pressable>
        )}
        <Pressable onPress={() => setShowFilters((v) => !v)} className="h-12 w-11 items-center justify-center" accessibilityRole="button"
          accessibilityLabel={filtered ? "ফিল্টার (চালু আছে)" : "ফিল্টার"} accessibilityState={{ expanded: showFilters }}>
          <Ionicons name={filtered || showFilters ? "options" : "options-outline"} size={22} color={filtered ? c.accent : c.text} />
          {filtered && <View className="absolute right-2.5 top-3 h-2 w-2 rounded-full bg-accent" />}
        </Pressable>
      </View>

      {(myDistrict !== "" || filtered) && (
        <ScrollView horizontal className="grow-0" contentContainerClassName="gap-2 px-3 pb-2" showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {myDistrict !== "" && <Chip label={name(myDistrict)} icon="star" a11y={`আমার জেলা: ${name(myDistrict)}`} on={filter.region === myDistrict} onPress={() => toggle("region", myDistrict)} />}
          {filter.region !== "" && filter.region !== myDistrict && <Chip label={name(filter.region)} on onPress={() => toggle("region", filter.region)} a11y={`${name(filter.region)} ফিল্টার সরান`} />}
          {filter.pos !== "" && <Chip label={name(filter.pos)} on onPress={() => toggle("pos", filter.pos)} a11y={`${name(filter.pos)} ফিল্টার সরান`} />}
          {filtered && <Chip label="সব মুছুন" icon="close" a11y="সব ফিল্টার মুছুন" on={false} onPress={() => setFilter(NO_FILTER)} />}
        </ScrollView>
      )}

      {showFilters && (
        <ScrollView className="max-h-80 border-b-hairline border-line" contentContainerClassName="gap-2 px-3 pb-3" keyboardShouldPersistTaps="handled">
          <Text className="mt-1 font-bn-bold text-13 text-muted">অঞ্চল</Text>
          <View className="flex-row flex-wrap gap-2">{codes.filter((x) => x.kind === "region").map((x) =>
            <Chip key={x.code} label={x.name} on={filter.region === x.code} onPress={() => toggle("region", x.code)} />)}</View>
          {filter.region !== "" && codes.some((x) => x.code === filter.region && x.kind === "region") && (
            <Chip label={filter.region === myDistrict ? "আমার জেলা (সরান)" : "এটি আমার জেলা"} icon={filter.region === myDistrict ? "star" : "star-outline"} on={false}
              onPress={() => settings.set("myDistrict", filter.region === myDistrict ? null : filter.region)} />
          )}
          <Text className="mt-1 font-bn-bold text-13 text-muted">জনগোষ্ঠী</Text>
          <View className="flex-row flex-wrap gap-2">{codes.filter((x) => x.kind === "community").map((x) =>
            <Chip key={x.code} label={x.name} on={filter.region === x.code} onPress={() => toggle("region", x.code)} />)}</View>
          <Text className="mt-1 font-bn-bold text-13 text-muted">পদ</Text>
          <View className="flex-row flex-wrap gap-2">{POS.map((p) => <Chip key={p} label={name(p)} on={filter.pos === p} onPress={() => toggle("pos", p)} />)}</View>
        </ScrollView>
      )}

      {browsing && !showHeader && letters.length > 1 && (
        <View className="border-b-hairline border-line"><Letters letters={letters} active={active} onPick={jump} /></View>
      )}

      {!browsing && rows.length > 0 && <Text className="px-4 pb-1 font-bn text-13 text-muted" accessibilityLiveRegion="polite">{count}টি শব্দ পাওয়া গেছে</Text>}
      {!browsing && rows.length === 0 ? (
        <Empty live icon="search" title={`“${query.trim()}” পাওয়া যায়নি`}
          hint={`বানান একটু বদলে দেখুন${filtered ? ", বা ফিল্টার সরিয়ে দিন" : ""}। Banglish-এও খোঁজা যায়, যেমন: boka`} />
      ) : (
      <View className="flex-1">
      <FlashList
        ref={list}
        data={rows}
        keyExtractor={(r) => String(r.id)}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onViewableItemsChanged={onViewable}
        onScrollBeginDrag={() => { pinned.current = false; }}
        onScroll={(e) => setPastHeader(e.nativeEvent.contentOffset.y > headerH - STRIP_H)}
        ListHeaderComponent={showHeader ? (
          <View className="gap-3 pt-1" onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
            <View className="mx-3 overflow-hidden rounded-3xl bg-accent">
              {/* Big faded mark: decoration only */}
              <Text className="absolute -bottom-10 -right-2 font-bn-bold text-[110px] leading-[150px] text-onAccent opacity-10"
                importantForAccessibility="no" accessibilityElementsHidden>গালি</Text>
              <Link href={{ pathname: "/word/[id]", params: { id: daily.id } }} asChild>
                <Pressable className="gap-1 p-5 pr-16 active:opacity-70" accessibilityRole="link" accessibilityLabel={`আজকের শব্দ: ${daily.word}। ${daily.meaning}`}>
                  <View className="flex-row items-center gap-1.5">
                    <Ionicons name="sparkles" size={fs(14)} color={c.onAccent} />
                    <Text className="font-bn-bold text-13 text-onAccent">আজকের শব্দ</Text>
                  </View>
                  <Text className="font-bn-bold text-32 leading-[3rem] text-onAccent">{daily.word}{sup(daily.sense)}</Text>
                  <Text className="font-bn text-15 text-onAccent opacity-90" numberOfLines={2}>{daily.meaning}</Text>
                  <View className="mt-3 flex-row items-center gap-1 self-start rounded-full bg-bg px-4 py-1.5">
                    <Text className="font-bn-bold text-14 text-accent">পুরোটা পড়ুন</Text>
                    <Ionicons name="arrow-forward" size={16} color={c.accent} />
                  </View>
                </Pressable>
              </Link>
              <Pressable onPress={toggleNotify} className="absolute right-3 top-3 h-11 w-11 items-center justify-center rounded-full bg-black/10 active:opacity-60"
                accessibilityRole="switch" accessibilityState={{ checked: notify }} accessibilityLabel="প্রতিদিন সকাল ৯টায় মনে করিয়ে দিন">
                <Ionicons name={notify ? "notifications" : "notifications-off-outline"} size={22} color={c.onAccent} />
              </Pressable>
            </View>

            <View className="mx-3 flex-row gap-2">
              <Tile icon="shuffle" label="এলোমেলো" onPress={random} />
              <Tile icon="map-outline" label="অঞ্চল ধরে" onPress={() => setShowFilters(true)} />
              <Tile icon="bookmark-outline" label={saved ? `বুকমার্ক (${bnDigits(saved)})` : "বুকমার্ক"} onPress={() => router.push("/bookmarks")} />
            </View>

            <View className="mt-2 flex-row items-baseline justify-between px-4">
              <Text className="font-bn-bold text-18 text-text" accessibilityRole="header">সব শব্দ</Text>
              <Text className="font-bn text-13 text-muted">বর্ণানুক্রমে</Text>
            </View>
            {letters.length > 1 && <Letters letters={letters} active={active} onPick={jump} />}
          </View>
        ) : null}
        renderItem={({ item }) => <WordRow item={item} hl={hl} />}
      />
      {/* Once the header's strip scrolls away, the same strip sticks to the top of the list. */}
      {showHeader && pastHeader && letters.length > 1 && (
        <View className="absolute left-0 right-0 top-0 border-b-hairline border-line bg-bg">
          <Letters letters={letters} active={active} onPick={jump} />
        </View>
      )}
      </View>
      )}
    </Screen>
  );
}
