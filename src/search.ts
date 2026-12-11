// Search keys shared by the app and tools/build-db.js (loaded there with --experimental-strip-types).
// Bangla key: folds spelling variants the book and its readers mix up, so near spellings still match.

// Applied in order after NFD (which splits য় ড় ঢ় into letter + nukta).
const FOLD: [RegExp, string][] = [
  [/[ডঢ]়/g, "র"], // ড় ঢ় -> র (ছেঁড়া / ছেরা)
  [/[়্ঁ‌‍]/g, ""], // hasanta, nukta (য় -> য), chandrabindu, ZWNJ/ZWJ
  [/ী/g, "ি"], [/ূ/g, "ু"], [/ঈ/g, "ই"], [/ঊ/g, "উ"],
  [/[শষ]/g, "স"], [/ণ/g, "ন"], [/ৎ/g, "ত"], [/ং/g, "ঙ"],
];

const isKeep = (c: string) => /[ঀ-৿a-z0-9 ]/.test(c);

/** Normalized key plus, for each key character, the index of the source character it came from. */
export function bnKeyMap(text: string): { key: string; map: number[] } {
  let key = "";
  const map: number[] = [];
  let space = true;
  for (let i = 0; i < text.length; i++) {
    // Fold one source character (with a following nukta, so ড় stays together) at a time to keep the index map.
    const start = i;
    let chunk = text[i].normalize("NFD");
    if (text[i + 1] === "়") chunk += text[++i];
    for (const [re, to] of FOLD) chunk = chunk.replace(re, to);
    for (const c of chunk.toLowerCase()) {
      const ch = isKeep(c) ? c : " ";
      if (ch === " " && space) continue; // collapse runs of spaces and punctuation
      space = ch === " ";
      key += ch;
      map.push(start);
    }
  }
  if (key.endsWith(" ")) { key = key.slice(0, -1); map.pop(); }
  return { key, map };
}

export const bnKey = (text: string) => bnKeyMap(text).key;

/** Source range [start, end) in text whose key contains `key`, for highlighting. */
export function findMatch(text: string, key: string): [number, number] | null {
  if (!key) return null;
  const { key: k, map } = bnKeyMap(text);
  const at = k.indexOf(key);
  if (at < 0) return null;
  const end = at + key.length;
  return [map[at], end < map.length ? map[end] : text.length];
}

// Banglish: both the word (transliterated) and the typed query reduce to a loose Latin skeleton.
const ROMAN: Record<string, string> = {
  অ: "o", আ: "a", ই: "i", ঈ: "i", উ: "u", ঊ: "u", ঋ: "ri", এ: "e", ঐ: "oi", ও: "o", ঔ: "ou",
  "া": "a", "ি": "i", "ী": "i", "ু": "u", "ূ": "u", "ৃ": "ri", "ে": "e", "ৈ": "oi", "ো": "o", "ৌ": "ou",
  ক: "k", খ: "kh", গ: "g", ঘ: "gh", ঙ: "ng", চ: "ch", ছ: "chh", জ: "j", ঝ: "jh", ঞ: "n",
  ট: "t", ঠ: "th", ড: "d", ঢ: "dh", ণ: "n", ত: "t", থ: "th", দ: "d", ধ: "dh", ন: "n",
  প: "p", ফ: "f", ব: "b", ভ: "bh", ম: "m", য: "j", র: "r", ল: "l", শ: "sh", ষ: "sh", স: "s", হ: "h",
  ৎ: "t", "ং": "ng", "ঃ": "h",
};

/** Latin skeleton: digraphs folded, "o" dropped (it is how people type Bangla's unwritten vowel, so it is unguessable). */
export function latinKey(s: string): string {
  return s.toLowerCase()
    .replace(/[^a-z]/g, "")
    .replace(/chh|ch/g, "c").replace(/sh/g, "s").replace(/kh/g, "k").replace(/gh/g, "g")
    .replace(/jh|z/g, "j").replace(/th/g, "t").replace(/dh/g, "d").replace(/ph/g, "f")
    .replace(/bh|v/g, "b").replace(/q/g, "k").replace(/w/g, "").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/o/g, "")
    .replace(/(.)\1+/g, "$1");
}

/** Looser fallback that also drops "a", for people who type the unwritten vowel as "a" (ধন: dhon / dhan). */
export const looseKey = (latin: string) => latin.replace(/a/g, "").replace(/(.)\1+/g, "$1");

/** Banglish key of a Bangla word: transliterate, then the same skeleton as a typed query. */
export function romanKey(word: string): string {
  const s = word.normalize("NFD")
    .replace(/ো/g, "ো").replace(/ৌ/g, "ৌ") // NFD splits these vowel signs; rejoin them
    .replace(/[ডঢ]়/g, "r").replace(/য়/g, "y")
    .replace(/্য/g, "") // ya-phala (ব্যাটা) is not typed as a letter
    .replace(/[়্ঁ]/g, "");
  return latinKey([...s].map((c) => ROMAN[c] ?? (/[a-z]/i.test(c) ? c : "")).join(""));
}

export const isLatin = (q: string) => /[a-z]/i.test(q) && !/[ঀ-৿]/.test(q);

// Optional filters; "" means any. Codes and POS are space separated, so match whole tokens.
const FILTER = `($region = '' OR ' ' || codes || ' ' LIKE '% ' || $region || ' %')
  AND ($pos = '' OR ' ' || pos || ' ' LIKE '% ' || $pos || ' %')`;

const BROWSE_SQL = `SELECT id, word, sense, meaning FROM entries WHERE ${FILTER} ORDER BY id`;
// Ranked: exact word, word prefix, word contains, meaning, example. Keys hold no % or _ (bnKey strips punctuation).
const BN_SQL = `SELECT id, word, sense, meaning, CASE
    WHEN word_key = $q THEN 0 WHEN word_key LIKE $q || '%' THEN 1 WHEN word_key LIKE '%' || $q || '%' THEN 2
    WHEN meaning_key LIKE '%' || $q || '%' THEN 3 ELSE 4 END AS rank
  FROM entries WHERE (word_key LIKE '%' || $q || '%' OR meaning_key LIKE '%' || $q || '%' OR examples_key LIKE '%' || $q || '%')
    AND ${FILTER}
  ORDER BY rank, id LIMIT 200`;
// Roman columns hold one key per spelling variant, space separated: match at a variant's start.
const ROMAN_SQL = `SELECT id, word, sense, meaning, CASE
    WHEN ' ' || roman || ' ' LIKE '% ' || $q || ' %' THEN 0 WHEN ' ' || roman LIKE '% ' || $q || '%' THEN 1
    WHEN ' ' || roman_loose || ' ' LIKE '% ' || $l || ' %' THEN 2 ELSE 3 END AS rank
  FROM entries WHERE (' ' || roman LIKE '% ' || $q || '%' OR ' ' || roman_loose LIKE '% ' || $l || '%') AND ${FILTER}
  ORDER BY rank, length(word), id LIMIT 200`;

export type Filter = { region: string; pos: string };
export const NO_FILTER: Filter = { region: "", pos: "" };

/** SQL + params for a typed query (empty query = browse in book order), and the Bangla key to highlight with. */
export function buildSearch(q: string, f: Filter = NO_FILTER): { sql: string; params: Record<string, string>; key: string } {
  const fp = { $region: f.region, $pos: f.pos };
  if (isLatin(q)) {
    const l = latinKey(q);
    if (l) return { sql: ROMAN_SQL, params: { $q: l, $l: looseKey(l), ...fp }, key: "" };
  }
  const key = isLatin(q) ? "" : bnKey(q);
  return key ? { sql: BN_SQL, params: { $q: key, ...fp }, key } : { sql: BROWSE_SQL, params: fp, key: "" };
}
