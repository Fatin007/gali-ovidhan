import * as Sharing from "expo-sharing";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { addHistory, isFavorite, toggleFavorite, usePref } from "../../prefs";
import { bnDigits, sup } from "../../theme";
import { ShareCard } from "../../ShareCard";
import { toast } from "../../toast";
import { HeaderBtn } from "../../ui";

type Example = { text: string; region?: string; src?: string };
type Entry = { word: string; sense: number | null; pos: string; codes: string; meaning: string; examples: string };
type Related = { id: number; word: string; sense: number | null; pos: string };

// Other entries sharing a meaning term (built by tools/build-db.js), most shared terms first.
const RELATED_SQL = `SELECT e.id, e.word, e.sense, e.pos FROM terms a
  JOIN terms b ON b.term = a.term AND b.entry_id != a.entry_id JOIN entries e ON e.id = b.entry_id
  WHERE a.entry_id = $id GROUP BY e.id ORDER BY count(*) DESC, e.id LIMIT 80`;

// The book writes adverbs as "ক্রি. বি." (with a space); read that as one label, not verb + noun.
const posTokens = (pos: string) => pos.replace("ক্রি. বি.", "ক্রি.বি.").split(" ").filter(Boolean);
const GROUP_ORDER = ["বি.", "বিণ.", "ক্রি.", "ক্রি.বি.", "অব্য.", ""];

/** Related words grouped by their first part of speech, in GROUP_ORDER ("" = other). */
function groupByPos(rows: Related[]) {
  const groups = new Map<string, Related[]>(GROUP_ORDER.map((g) => [g, []]));
  for (const r of rows) {
    const g = posTokens(r.pos)[0] ?? "";
    (groups.get(g) ?? groups.get("")!).push(r);
  }
  return [...groups].filter(([, list]) => list.length > 0);
}

export default function WordDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useSQLiteContext();
  const [entry, setEntry] = useState<Entry | null>(null);
  const [related, setRelated] = useState<Related[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const favorites = usePref("favorites", "[]");
  const showExamples = usePref("showExamples", "1") === "1";
  const card = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    db.getFirstAsync<Entry>("SELECT word, sense, pos, codes, meaning, examples FROM entries WHERE id = ?", Number(id)).then((e) => {
      setEntry(e);
      if (e) addHistory({ w: e.word, s: e.sense });
    });
    db.getAllAsync<Related>(RELATED_SQL, { $id: Number(id) }).then(setRelated);
    db.getAllAsync<{ code: string; name: string }>("SELECT code, name FROM codes").then((r) =>
      setNames(Object.fromEntries(r.map((c) => [c.code, c.name]))));
  }, [db, id]);

  if (!entry) return <Stack.Screen options={{ title: "" }} />;
  const ref = { w: entry.word, s: entry.sense };
  const fav = isFavorite(favorites, ref);
  const examples: Example[] = JSON.parse(entry.examples);
  const codes = entry.codes ? entry.codes.split(" ") : [];
  const pos = posTokens(entry.pos);

  const tags = [...pos.map((p) => ({ label: names[p] ?? p, filled: true })), ...codes.map((c) => ({ label: names[c] ?? c, filled: false }))];
  const bookmark = () => {
    toggleFavorite(ref);
    toast(fav ? "বুকমার্ক থেকে সরানো হয়েছে" : "বুকমার্কে সেভ হয়েছে", fav ? "bookmark-outline" : "bookmark");
  };

  const share = async () => {
    try {
      const uri = await captureRef(card, { format: "png", quality: 1, fileName: "gali-ovidhan" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: entry.word });
    } catch (err) {
      Alert.alert("শেয়ার করা যায়নি", String(err));
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["bottom", "left", "right"]}>
      <Stack.Screen options={{
        title: "", // the word is the page's hero title below
        headerShadowVisible: false,
        headerRight: () => (
          <View className="-mr-2 flex-row">
            <HeaderBtn icon={fav ? "bookmark" : "bookmark-outline"} a11y="বুকমার্ক" selected={fav} onPress={bookmark} />
            <HeaderBtn icon="share-outline" a11y="ছবি হিসেবে শেয়ার করুন" onPress={share} />
          </View>
        ),
      }} />
      {/* max width keeps a readable line length on tablets */}
      <ScrollView contentContainerClassName="w-full max-w-[680px] self-center gap-6 p-4 pb-8">
        <View className="gap-3">
          <Text className="font-bn-bold text-40 leading-[3.5rem] text-text" selectable accessibilityRole="header">{entry.word}{sup(entry.sense)}</Text>
          {tags.length > 0 && (
            <View className="flex-row flex-wrap gap-1.5">
              {tags.map((t) => (
                <Text key={t.label} className={`overflow-hidden rounded-full border border-accent px-2.5 py-0.5 font-bn text-13 ${t.filled ? "bg-accent text-onAccent" : "text-accent"}`}>{t.label}</Text>
              ))}
            </View>
          )}
        </View>

        <View className="gap-1.5 rounded-2xl bg-input p-4">
          <Text className="font-bn-bold text-13 text-accent">অর্থ</Text>
          <Text className="font-bn text-19 leading-30 text-text" selectable>{entry.meaning}</Text>
        </View>

        {showExamples && examples.length > 0 && (
          <View className="gap-3">
            <Text className="font-bn-bold text-15 text-muted">উদাহরণ</Text>
            {examples.map((x, i) => (
              <View key={i} className="gap-0.5 border-l-[3px] border-accent py-1 pl-3">
                {x.region && <Text className="font-bn-bold text-13 text-accent">{names[x.region] ?? x.region}</Text>}
                <Text className="font-bn text-16 leading-26 text-text" selectable>{x.text}</Text>
                {x.src && <Text className="font-bn text-13 text-muted">— {x.src}</Text>}
              </View>
            ))}
          </View>
        )}

        {related.length > 0 && (
          <View className="gap-3">
            <Text className="font-bn-bold text-15 text-muted">একই অর্থের অন্য শব্দ</Text>
            {groupByPos(related).map(([g, list]) => (
              <View key={g} className="gap-2">
                <Text className="font-bn-bold text-14 text-text">{g ? names[g] ?? g : "অন্যান্য"} ({bnDigits(list.length)})</Text>
                <View className="flex-row flex-wrap gap-2">
                  {list.map((r) => (
                    <Pressable key={r.id} onPress={() => router.push({ pathname: "/word/[id]", params: { id: r.id } })}
                      hitSlop={4} className="min-h-10 justify-center rounded-full bg-input px-3.5 active:opacity-50" accessibilityRole="link">
                      <Text className="font-bn text-15 text-text">{r.word}{sup(r.sense)}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <ShareCard ref={card} word={entry.word + sup(entry.sense)} tags={tags} meaning={entry.meaning}
        example={showExamples ? examples[0]?.text : undefined} />
    </SafeAreaView>
  );
}
