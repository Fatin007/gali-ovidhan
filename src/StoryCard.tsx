import Ionicons from "@expo/vector-icons/Ionicons";
import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import { useState, type ComponentRef, type Ref, type RefObject } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { captureRef } from "react-native-view-shot";
import { logEvent } from "./anon";
import { settings } from "./prefs";
import { font } from "./theme";
import { toast } from "./toast";

// Brand colors, not the app theme: the picture must look the same whatever the user's theme or accent.
const RED = "#C8102E";
const bold = { fontFamily: font.bold };
const reg = { fontFamily: font.regular };
// screenshots for the share guide (assets/guide, made on a real phone)
const GUIDE = [
  require("../assets/guide/step1.jpg"), require("../assets/guide/step2.jpg"), require("../assets/guide/step3.jpg"),
  require("../assets/guide/step4.jpg"), require("../assets/guide/step5.jpg"), require("../assets/guide/step6.jpg"),
  require("../assets/guide/step7.jpg"), require("../assets/guide/step8.jpg"),
];

type Props =
  | { kind: "ask"; username: string; prompt: string; photo?: string }
  | { kind: "reply"; username: string; prompt: string; message: string; reply: string };

/**
 * The 9:16 Instagram story picture. Drawn off screen at 360×640dp (fixed px sizes, so the user's
 * font-size setting can't change it) and captured at 1080×1920.
 */
/** Round photo with a white ring; `size` in dp. */
const Avatar = ({ uri, size, onLoad }: { uri: string; size: number; onLoad?: () => void }) => (
  <Image source={{ uri }} onLoad={onLoad} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 3, borderColor: "#fff" }} />
);

/**
 * `onReady` fires once the picture is fully drawn (after the photo loads, if there is one): the moment
 * `useStoryShare().makePreview` can capture it.
 */
export function StoryCard({ ref, onReady, ...p }: Props & { ref: Ref<ComponentRef<typeof View>>; onReady?: () => void }) {
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden
      style={{ position: "absolute", left: -10000, top: 0 }}>
      <View ref={ref} collapsable={false} onLayout={p.kind === "ask" && p.photo ? undefined : onReady}
        style={{ width: 360, height: 640, backgroundColor: RED, padding: 28, justifyContent: "center", overflow: "hidden" }}>
        <Text style={[bold, { position: "absolute", right: -30, bottom: -60, fontSize: 200, lineHeight: 300, color: "#fff", opacity: 0.07 }]}>গালি</Text>

        {p.kind === "ask" ? (
          <>
            <View style={{ backgroundColor: "#fff", borderRadius: 28, padding: 22, gap: 6, ...(p.photo && { marginTop: 52, paddingTop: 62, alignItems: "center" }) }}>
              {p.photo && <View style={{ position: "absolute", top: -52, left: 100 }}><Avatar uri={p.photo} size={104} onLoad={onReady} /></View>}
              <Text style={[reg, { fontSize: 14, color: "#6b6b6b" }]}>@{p.username}</Text>
              <Text style={[bold, { fontSize: 26, lineHeight: 38, color: "#111", textAlign: p.photo ? "center" : "left" }]}>{p.prompt}</Text>
            </View>
            {/* where the link sticker goes */}
            <View style={{ marginTop: 22, height: 70, borderRadius: 18, borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(255,255,255,.7)", alignItems: "center", justifyContent: "center" }}>
              <Text style={[bold, { fontSize: 16, color: "#fff" }]}>👆 Link sticker here</Text>
            </View>
          </>
        ) : (
          <>
            {/* the owner's prompt on dark, then the anonymous message on white, then the answer */}
            <View style={{ borderRadius: 26, overflow: "hidden" }}>
              <View style={{ backgroundColor: "#1d1d1d", paddingHorizontal: 18, paddingVertical: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[reg, { fontSize: 12, color: "#aaa" }]}>@{p.username}</Text>
                  <Text numberOfLines={3} style={[bold, { fontSize: 16, lineHeight: 24, color: "#fff" }]}>{p.prompt}</Text>
                </View>
              </View>
              <View style={{ backgroundColor: "#fff", padding: 20, gap: 4 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="eye-off" size={15} color={RED} />
                  <Text style={[bold, { fontSize: 13, color: RED }]}>Anonymous message</Text>
                </View>
                <Text numberOfLines={6} style={[bold, { fontSize: 20, lineHeight: 31, color: "#111" }]}>{p.message}</Text>
              </View>
            </View>
            <View style={{ marginTop: 22, flexDirection: "row", alignItems: "center", gap: 6, opacity: 0.85 }}>
              <Ionicons name="arrow-undo" size={15} color="#fff" />
              <Text style={[bold, { fontSize: 13, color: "#fff" }]}>My reply</Text>
            </View>
            <Text numberOfLines={5} style={[bold, { marginTop: 2, fontSize: 24, lineHeight: 37, color: "#fff" }]}>{p.reply}</Text>
          </>
        )}

        <View style={{ position: "absolute", left: 28, right: 28, bottom: 26, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ backgroundColor: "#fff", borderRadius: 8, paddingHorizontal: 6, height: 24, justifyContent: "center" }}>
            <Text style={[bold, { fontSize: 12, lineHeight: 18, color: RED }]}>গালি</Text>
          </View>
          <Text style={[bold, { fontSize: 15, color: "#fff" }]}>Gali De</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Story sharing: copies the link (Instagram won't let apps add the link sticker, the user pastes it),
 * shows the step-by-step guide the first times, then opens the share sheet with the picture.
 * `card` is the ref given to the screen's StoryCard; render `guide` somewhere in the screen.
 * `preview` is a small copy of the picture for showing on screen, made by `makePreview` (StoryCard's onReady).
 */
export function useStoryShare(card: RefObject<ComponentRef<typeof View> | null>) {
  const [link, setLink] = useState<string | null>(null); // the guide is open for this link
  const [never, setNever] = useState(false);
  const [preview, setPreview] = useState<string>();

  const makePreview = () => {
    requestAnimationFrame(() => { captureRef(card, { format: "jpg", quality: 0.9, width: 360, height: 640 }).then(setPreview, console.warn); });
  };

  const shareImage = async () => {
    try {
      const uri = await captureRef(card, { format: "png", quality: 1, width: 1080, height: 1920, fileName: "gali-de-story" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Share to story" });
      logEvent("share");
    } catch (e) {
      console.warn(e);
      toast("Couldn't share", "alert-circle");
    }
  };

  const share = async (l: string) => {
    if (settings.get("stickerGuide") === "off") {
      await Clipboard.setStringAsync(l);
      toast("Link copied, paste it in the sticker", "link");
      await shareImage();
    } else setLink(l);
  };

  const go = async () => {
    if (never) settings.set("stickerGuide", "off");
    if (link) await Clipboard.setStringAsync(link);
    setLink(null);
    shareImage();
  };

  // each step: what to do, then a phone screenshot with the tap spot circled
  const step = (n: number, text: string) => (
    <View className="gap-2">
      <View className="flex-row gap-3">
        <View className="h-7 w-7 items-center justify-center rounded-full bg-accent"><Text className="font-bn-bold text-14 text-onAccent">{n}</Text></View>
        <Text className="flex-1 font-bn text-15 leading-22 text-text">{text}</Text>
      </View>
      <Image source={GUIDE[n - 1]} accessibilityLabel={`Step ${n} screenshot`}
        style={{ width: 216, height: 480, borderRadius: 14, alignSelf: "center", borderWidth: 1, borderColor: "#8884" }} />
    </View>
  );

  const guide = (
    <Modal visible={link !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setLink(null)}>
      <View className="flex-1 items-center justify-center p-5">
        {/* backdrop is a sibling, not a parent, so it can't steal the card's scroll */}
        <Pressable className="absolute inset-0 bg-black/50" onPress={() => setLink(null)} accessibilityLabel="Close" />
        <View className="max-h-[90%] w-full max-w-[420px] rounded-3xl border border-line bg-bg" accessibilityViewIsModal>
          <ScrollView contentContainerClassName="gap-4 p-6">
            <Text className="font-bn-bold text-19 text-text" accessibilityRole="header">How to put it on your story</Text>
            {preview && <Image source={{ uri: preview }} accessibilityLabel="Your story picture"
              style={{ width: 117, height: 208, borderRadius: 12, alignSelf: "center" }} />}
            {step(1, "Tap “Share to story”. Your link gets copied by itself.")}
            {step(2, "Scroll down a little and tap “Instagram Stories”.")}
            {step(3, "In Instagram, tap the sticker button at the top.")}
            {step(4, "Tap “Link”.")}
            {step(5, "Tap your link above the keyboard (or hold the box and tap “Paste”).")}
            {step(6, "Tap “Done”.")}
            {step(7, "Drag the link sticker onto the dashed box.")}
            {step(8, "Tap “Your story”. Done! New messages show up in Gali De 🤫")}
            <Pressable onPress={() => setNever(!never)} className="min-h-11 flex-row items-center gap-2" accessibilityRole="checkbox" accessibilityState={{ checked: never }}>
              <Ionicons name={never ? "checkbox" : "square-outline"} size={22} color="#888" />
              <Text className="font-bn text-14 text-sub">Don’t show this again</Text>
            </Pressable>
            <Pressable onPress={go} accessibilityRole="button" className="min-h-12 items-center justify-center rounded-xl bg-accent active:opacity-80">
              <Text className="font-bn-bold text-16 text-onAccent">Share to story</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return { share, guide, preview, makePreview, showGuide: setLink };
}
