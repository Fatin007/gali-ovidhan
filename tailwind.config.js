// Colors come from the JS palettes in src/theme.ts, injected as CSS variables with vars() at the root.
const color = (k) => `var(--${k})`;
const keys = ["bg", "text", "sub", "muted", "line", "accent", "onAccent", "input", "hl", "card", "cardLabel", "chip", "danger"];
// Font sizes in rem with rem = 16 * the user's font scale, so "text-18" is 18dp at normal size.
const { hairlineWidth } = require("nativewind/theme");
const px = (n) => `${n / 16}rem`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: Object.fromEntries(keys.map((k) => [k, color(k)])),
      fontFamily: { bn: ["NotoSansBengali_400Regular"], "bn-bold": ["NotoSansBengali_700Bold"] },
      fontSize: Object.fromEntries([12, 13, 14, 15, 16, 17, 18, 19, 22, 24, 28, 32, 40].map((n) => [n, px(n)])),
      borderWidth: { hairline: hairlineWidth() },
      lineHeight: Object.fromEntries([22, 26, 30].map((n) => [n, px(n)])),
    },
  },
  plugins: [],
};
