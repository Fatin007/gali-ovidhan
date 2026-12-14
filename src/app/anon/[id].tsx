import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { ago, blockSender, deleteMessage, linkFor, markRead, reportMessage, saveReply, useInbox, useProfile, useUser } from "../../anon";
import { StoryCard, useStoryShare } from "../../StoryCard";
import { useTheme } from "../../theme";
import { confirmDelete, toast } from "../../toast";
import { HeaderBtn } from "../../ui";

const MAX = 300;

/** One anonymous message: read it, reply, and post the reply as an Instagram story. */
export default function MessagePage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const profile = useProfile(user?.uid);
  const inbox = useInbox(user?.uid); // same query as the inbox tab, so Firestore serves it from the live cache
  const m = inbox?.find((x) => x.id === id);
  const [draft, setDraft] = useState<string>();
  const [busy, setBusy] = useState(false);
  const card = useRef<ComponentRef<typeof View>>(null);
  const story = useStoryShare(card);
  const { c } = useTheme();
  const reply = draft ?? m?.reply?.text ?? "";

  useEffect(() => { if (user && m && !m.read) markRead(user.uid, m.id).catch(console.warn); }, [user, m]);

  if (!user || !profile || !inbox) return <ActivityIndicator className="flex-1 bg-bg" color={c.accent} />;
  if (!m) return (
    <View className="flex-1 items-center justify-center bg-bg p-6">
      <Stack.Screen options={{ title: "Message" }} />
      <Text className="font-bn text-16 text-muted">This message is gone.</Text>
    </View>
  );

  const link = linkFor(profile.username);
  const remove = () => confirmDelete("Delete this message?", "This can't be undone.", "Delete", async () => {
    try { await deleteMessage(user.uid, m.id); router.back(); toast("Deleted", "trash"); }
    catch (e) { console.warn(e); toast("Couldn't delete", "alert-circle"); }
  });
  const block = () => confirmDelete("Block this sender?",
    "They won't be able to send you messages any more, and they won't know you blocked them.", "Block", async () => {
      try { await blockSender(user.uid, m.ipHash!); toast("Sender blocked", "ban"); }
      catch (e) { console.warn(e); toast("Couldn't block. Check your internet.", "alert-circle"); }
    });
  const report = () => confirmDelete("Report this message?",
    "Report threats, sexual content about real people, or someone's phone number or address. We'll review it.", "Report", async () => {
      try { await reportMessage(user.uid, m); toast("Reported. Thanks!", "flag"); }
      catch (e) { console.warn(e); toast("Couldn't report. Check your internet.", "alert-circle"); }
    });
  const replyAndShare = async () => {
    setBusy(true);
    try {
      if (reply.trim() !== m.reply?.text) await saveReply(user.uid, m.id, reply.trim());
      await story.share(link);
    } catch (e) { console.warn(e); toast("Couldn't save the reply. Check your internet.", "alert-circle"); }
    setBusy(false);
  };

  return (
    <SafeAreaView className="flex-1 bg-bg" edges={["left", "right", "bottom"]}>
      <Stack.Screen options={{ title: "Message", headerRight: () => <HeaderBtn icon="trash-outline" a11y="Delete message" onPress={remove} /> }} />
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <ScrollView contentContainerClassName="gap-4 p-4" keyboardShouldPersistTaps="handled">
          <View className="gap-2 rounded-3xl bg-input p-5">
            <Text className="font-bn-bold text-13 text-accent">Anonymous message 🤫 · {ago(m.createdAt)}</Text>
            <Text className="font-bn-bold text-20 leading-32 text-text" selectable>{m.text}</Text>
          </View>
          <View className="flex-row gap-3">
            {/* old messages (before blocking existed) have no sender hash */}
            {!!m.ipHash && <SmallBtn icon="ban-outline" label="Block sender" onPress={block} />}
            <SmallBtn icon="flag-outline" label="Report" onPress={report} />
          </View>
          <Text className="font-bn-bold text-16 text-text">Your reply</Text>
          <TextInput value={reply} onChangeText={setDraft} maxLength={MAX} multiline placeholder="Write a reply…" accessibilityLabel="Reply"
            className="min-h-28 rounded-2xl bg-input p-4 font-bn text-17 text-text" textAlignVertical="top" placeholderTextColor={c.muted} />
          <Text className="-mt-2 self-end font-bn text-12 text-muted">{reply.length}/{MAX}</Text>
          <Pressable onPress={replyAndShare} disabled={busy || !reply.trim()} accessibilityRole="button" accessibilityState={{ disabled: busy || !reply.trim(), busy }}
            className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl bg-accent px-4 active:opacity-80 ${!reply.trim() ? "opacity-40" : ""}`}>
            {busy ? <ActivityIndicator color={c.onAccent} /> : <Text className="font-bn-bold text-16 text-onAccent">Reply and share to story</Text>}
          </Pressable>
          <Text className="font-bn text-13 text-muted">The story picture shows the message and your reply.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
      <StoryCard ref={card} kind="reply" username={profile.username} prompt={profile.prompt} message={m.text} reply={reply || "…"} />
      {story.guide}
    </SafeAreaView>
  );
}

function SmallBtn({ icon, label, onPress }: { icon: "ban-outline" | "flag-outline"; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      className="min-h-11 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-line active:opacity-70">
      <Ionicons name={icon} size={18} color={c.sub} importantForAccessibility="no" />
      <Text className="font-bn-bold text-14 text-sub">{label}</Text>
    </Pressable>
  );
}
