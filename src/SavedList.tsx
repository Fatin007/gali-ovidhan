import { FlashList } from "@shopify/flash-list";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { clearHistory, LIST_SQL, usePref } from "./prefs";
import { bnDigits } from "./theme";
import { confirmDelete, toast } from "./toast";
import { Chip, Empty, Screen, WordRow, type IconName, type Row } from "./ui";

const KINDS = {
  history: { title: "সাম্প্রতিক", icon: "time-outline", empty: "এখনো কোনো শব্দ দেখা হয়নি", hint: "যে শব্দগুলো খুলবেন, সেগুলো এখানে থাকবে" },
  favorites: { title: "বুকমার্ক", icon: "bookmark-outline", empty: "কোনো বুকমার্ক নেই", hint: "শব্দের পাতায় বুকমার্ক চিহ্নে চাপলে এখানে জমা হবে" },
} as const;

/** The Recent and Bookmarks tabs: a stored word list (see prefs.ts) shown as rows. */
export function SavedList({ kind }: { kind: keyof typeof KINDS }) {
  const db = useSQLiteContext();
  const k = KINDS[kind];
  const list = usePref(kind, "[]");
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => { db.getAllAsync<Row>(LIST_SQL, { $list: list }).then(setRows); }, [db, list]);

  return (
    <Screen title={k.title} right={kind === "history" && rows.length > 0
      ? <Chip label="মুছুন" icon="trash-outline" a11y="সাম্প্রতিক তালিকা মুছুন" on={false}
        onPress={() => confirmDelete("সাম্প্রতিক তালিকা মুছবেন?", `দেখা ${bnDigits(rows.length)}টি শব্দের তালিকা মুছে যাবে। বুকমার্ক থাকবে।`, "মুছুন",
          () => { clearHistory(); toast("সাম্প্রতিক তালিকা মুছে ফেলা হয়েছে", "trash"); })} /> : undefined}>
      {rows.length === 0 ? (
        <Empty icon={k.icon as IconName} title={k.empty} hint={k.hint} />
      ) : (
        <FlashList data={rows} keyExtractor={(r) => String(r.id)} renderItem={({ item }) => <WordRow item={item} />} />
      )}
    </Screen>
  );
}
