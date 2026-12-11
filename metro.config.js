const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("db"); // ships assets/gali.db inside the app
// inlineRem: false keeps rem a runtime value, so the font-size setting can scale every text class (theme.ts).
module.exports = withNativeWind(config, { input: "./global.css", inlineRem: false });
