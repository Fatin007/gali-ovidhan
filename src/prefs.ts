import Storage from "expo-sqlite/kv-store";
import { useSyncExternalStore } from "react";

// User data lives in its own SQLite file (expo-sqlite kv-store), so replacing gali.db on update never wipes it.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export const settings = {
  get: (key: string) => Storage.getItemSync(key),
  set: (key: string, value: string | null) => {
    if (value === null) Storage.removeItemSync(key); else Storage.setItemSync(key, value);
    listeners.forEach((l) => l());
  },
};

/** A stored setting; every component using it re-renders when it changes. */
export const usePref = (key: string, fallback: string) => useSyncExternalStore(subscribe, () => settings.get(key) ?? fallback);

// Favorites and history store word + sense, not row ids: ids shift when gali.db is rebuilt with new entries.
export type WordRef = { w: string; s: number | null };
const same = (a: WordRef, b: WordRef) => a.w === b.w && a.s === b.s;
const read = (key: string): WordRef[] => JSON.parse(settings.get(key) ?? "[]");
const write = (key: string, list: WordRef[]) => settings.set(key, JSON.stringify(list));

export const isFavorite = (list: string, r: WordRef) => (JSON.parse(list) as WordRef[]).some((x) => same(x, r));
export function toggleFavorite(r: WordRef) {
  const list = read("favorites");
  const i = list.findIndex((x) => same(x, r));
  if (i >= 0) list.splice(i, 1); else list.unshift(r);
  write("favorites", list);
}
export const addHistory = (r: WordRef) => write("history", [r, ...read("history").filter((x) => !same(x, r))].slice(0, 100));
export const clearHistory = () => settings.set("history", null);
export const clearFavorites = () => settings.set("favorites", null);

/** Rows for a stored list (JSON of WordRef), in list order. */
export const LIST_SQL = `SELECT e.id, e.word, e.sense, e.meaning FROM json_each($list) j
  JOIN entries e ON e.word = json_extract(j.value, '$.w') AND e.sense IS json_extract(j.value, '$.s')
  ORDER BY j.key, e.id`;
