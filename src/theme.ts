import { vars } from "nativewind";
import { useMemo } from "react";
import { useColorScheme } from "react-native";
import { usePref } from "./prefs";

// Custom fonts ignore fontWeight on Android, so bold is a separate family (className "font-bn" / "font-bn-bold").
export const font = { regular: "NotoSansBengali_400Regular", bold: "NotoSansBengali_700Bold" };

export const sup = (sense: number | null) => (sense ? "¹²³"[sense - 1] ?? "" : "");
export const bnDigits = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);

const light = {
  bg: "#ffffff", text: "#111111", sub: "#555555", muted: "#6b6b6b", line: "#e2e2e2", accent: "#c8102e",
  onAccent: "#ffffff", input: "#f2f2f4", hl: "#ffe58a", card: "#fff6dc", cardLabel: "#8a5200", chip: "#8a8a8a",
  danger: "#c62828",
};
// All text pairs measured >= 4.5:1 and chip outlines >= 3:1 in every mode.
const dark: typeof light = {
  bg: "#121212", text: "#eeeeee", sub: "#bbbbbb", muted: "#999999", line: "#333333", accent: "#ff8a94",
  onAccent: "#111111", input: "#242424", hl: "#7a5c00", card: "#2a2410", cardLabel: "#f0b050", chip: "#777777",
  danger: "#ff8a80",
};
// AMOLED: true black saves battery on OLED screens.
const black: typeof light = { ...dark, bg: "#000000", input: "#171717", line: "#262626", card: "#1f1a08" };

/** Accent colors: [light-mode value, dark-mode value]; white text on the first, #111 on the second, both >= 4.5:1. */
export const ACCENTS = {
  crimson: { name: "লাল", c: ["#c8102e", "#ff8a94"] },
  blue: { name: "নীল", c: ["#0066cc", "#6cb4ff"] },
  green: { name: "সবুজ", c: ["#0b7a50", "#5fd4a4"] },
  purple: { name: "বেগুনি", c: ["#6d28d9", "#c0a6ff"] },
  orange: { name: "কমলা", c: ["#b45309", "#f7b34c"] },
} as const;
export type Accent = keyof typeof ACCENTS;
export const MODES = [["system", "ফোনের মতো"], ["light", "হালকা"], ["dark", "গাঢ়"], ["black", "কালো"]] as const;

export type Palette = typeof light;
// The palette as CSS variables, for the color classes in tailwind.config.js (bg-bg, text-text, border-line, ...).
const toVars = (p: Palette) => vars(Object.fromEntries(Object.entries(p).map(([k, v]) => [`--${k}`, v])));
const cache = new Map<string, { c: Palette; vars: ReturnType<typeof toVars> }>();
function palette(mode: "light" | "dark" | "black", accent: Accent) {
  const key = `${mode}:${accent}`;
  if (!cache.has(key)) {
    const base = { light, dark, black }[mode];
    const c = { ...base, accent: ACCENTS[accent].c[mode === "light" ? 0 : 1] };
    cache.set(key, { c, vars: toVars(c) });
  }
  return cache.get(key)!;
}

export type Theme = { c: Palette; dark: boolean; scale: number; vars: ReturnType<typeof toVars>; fs: (size: number) => number };

/** Colors and font sizes from the user's settings ("theme": system/light/dark/black, "accent", "fontScale"). */
export function useTheme(): Theme {
  const mode = usePref("theme", "system");
  const accentPref = usePref("accent", "crimson");
  const scale = Number(usePref("fontScale", "1"));
  const system = useColorScheme();
  const resolved = mode === "system" ? (system === "dark" ? "dark" : "light") : (mode as "light" | "dark" | "black");
  const accent: Accent = accentPref in ACCENTS ? (accentPref as Accent) : "crimson";
  return useMemo(() => {
    const p = palette(resolved, accent);
    return { c: p.c, vars: p.vars, dark: resolved !== "light", scale, fs: (n: number) => Math.round(n * scale) };
  }, [resolved, accent, scale]);
}
