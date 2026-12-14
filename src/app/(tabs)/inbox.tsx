import Ionicons from "@expo/vector-icons/Ionicons";
import { FlashList } from "@shopify/flash-list";
import * as Clipboard from "expo-clipboard";
import { Link } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, Share, Switch, Text, TextInput, View } from "react-native";
import { ago, claimUsername, configured, deleteAccount, linkFor, logDailyActive, setPaused, useUpdate, pickPhoto, PROMPT_IDEAS, PROMPT_MAX, registerPush, savePrompt, signIn, upgradePrompt, signOut, useInbox, useProfile, USERNAME_RE, useUser, type Gender, type Message, type Profile } from "../../anon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { settings, usePref } from "../../prefs";
import { StoryCard, useStoryShare } from "../../StoryCard";
import { useTheme } from "../../theme";
import { confirmDelete, toast } from "../../toast";
import { HeaderBtn, Screen } from "../../ui";

function Button({ label, icon, onPress, busy, disabled, light }:
  { label: string; icon?: string; onPress: () => void; busy?: boolean; disabled?: boolean; light?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={busy || disabled} accessibilityRole="button" accessibilityState={{ disabled: busy || disabled, busy }}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-xl px-4 active:opacity-80 ${light ? "border border-chip" : "bg-accent"} ${disabled ? "opacity-40" : ""}`}>
      {busy ? <ActivityIndicator color={light ? c.text : c.onAccent} /> : icon &&
        <Ionicons name={icon as never} size={20} color={light ? c.text : c.onAccent} importantForAccessibility="no" />}
      <Text className={`font-bn-bold text-16 ${light ? "text-text" : "text-onAccent"}`}>{label}</Text>
    </Pressable>
  );
}

function SignedOut() {
  const [busy, setBusy] = useState(false);
  const login = async () => {
    setBusy(true);
    try { await signIn(); } catch (e) { console.warn(e); toast("Sign-in failed, please try again", "alert-circle"); }
    setBusy(false);
  };
  return (
    <View className="flex-1 justify-center gap-4 p-6">
      <Text className="font-bn-bold text-24 text-text">Get anonymous gali from your friends 🤫</Text>
      <Text className="font-bn text-16 leading-26 text-sub">
        Make your own link and put it on your Instagram story, or anywhere.
      </Text>
      <Button label="Sign in with Google" icon="logo-google" onPress={login} busy={busy} />
      <Text className="font-bn text-13 text-muted">You don’t need to sign in for the dictionary. Only this section needs it.</Text>
    </View>
  );
}

/** First login: pick a username and say male / female (decides which gali the send page suggests). */
function Setup({ uid }: { uid: string }) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const valid = USERNAME_RE.test(name);
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if ((await claimUsername(uid, name, gender!)) === "taken") setError("That username is taken. Try another one.");
    } catch (e) { console.warn(e); setError("Couldn't save. Check your internet and try again."); }
    setBusy(false);
  };
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1">
      <ScrollView contentContainerClassName="gap-5 p-6" keyboardShouldPersistTaps="handled">
        <View className="gap-2">
          <Text className="font-bn-bold text-16 text-text">Username</Text>
          <TextInput value={name} onChangeText={(t) => setName(t.toLowerCase().replace(/[^a-z0-9_.]/g, ""))} maxLength={20}
            autoCapitalize="none" autoCorrect={false} placeholder="e.g. rafi_99" accessibilityLabel="Username"
            className="min-h-12 rounded-xl bg-input px-4 font-bn text-18 text-text" />
          <Text className="font-bn text-13 text-muted">
            {name ? linkFor(name) : "3–20 characters: lowercase letters, numbers, _ and . You can't change it later."}
          </Text>
        </View>
        <View className="gap-2">
          <Text className="font-bn-bold text-16 text-text">You are</Text>
          <View className="flex-row gap-3" accessibilityRole="radiogroup">
            {([["m", "Male"], ["f", "Female"]] as const).map(([v, l]) => (
              <Pressable key={v} onPress={() => setGender(v)} accessibilityRole="radio" accessibilityState={{ checked: gender === v }}
                className={`min-h-12 flex-1 items-center justify-center rounded-xl border ${gender === v ? "border-accent bg-accent" : "border-chip"}`}>
                <Text className={`font-bn-bold text-16 ${gender === v ? "text-onAccent" : "text-text"}`}>{l}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="font-bn text-13 text-muted">This decides which gali your link suggests to people.</Text>
        </View>
        {error ? <Text className="font-bn text-14 text-danger" accessibilityLiveRegion="polite">{error}</Text> : null}
        <Button label="Create my link" onPress={save} busy={busy} disabled={!valid || !gender} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Bottom sheet: change the prompt (saved to Firestore) and the story photo (local only, saved at once). */
function EditLink({ uid, profile, onClose }: { uid: string; profile: Profile; onClose: () => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(profile.prompt);
  const [busy, setBusy] = useState(false);
  const photo = usePref("storyPhoto", "");
  const { bottom } = useSafeAreaInsets();
  const clean = text.trim();
  const save = async () => {
    if (clean === profile.prompt) return onClose();
    setBusy(true);
    try { await savePrompt(uid, clean); toast("Saved", "checkmark-circle"); onClose(); }
    catch (e) { console.warn(e); toast("Couldn't save. Check your internet and try again.", "alert-circle"); setBusy(false); }
  };
  const choose = () => pickPhoto().catch((e) => { console.warn(e); toast("Couldn't add the photo", "alert-circle"); });
  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end">
        <Pressable className="absolute inset-0 bg-black/50" onPress={onClose} accessibilityLabel="Close" />
        <ScrollView className="grow-0 rounded-t-3xl bg-bg" contentContainerClassName="gap-4 p-6" contentContainerStyle={{ paddingBottom: bottom + 24 }} keyboardShouldPersistTaps="handled">
          <Text className="font-bn-bold text-19 text-text" accessibilityRole="header">Edit your link</Text>
          <Text className="font-bn-bold text-16 text-text">What should people send you?</Text>
          <TextInput value={text} onChangeText={setText} maxLength={PROMPT_MAX} multiline accessibilityLabel="Your prompt"
            className="min-h-20 rounded-2xl border-2 border-accent bg-input p-4 font-bn text-17 text-text" textAlignVertical="top" placeholderTextColor={c.muted} />
          <Text className="-mt-2 self-end font-bn text-12 text-muted">{text.length}/{PROMPT_MAX}</Text>
          <View className="flex-row flex-wrap gap-2">
            {PROMPT_IDEAS.map((p) => (
              <Pressable key={p} onPress={() => setText(p)} accessibilityRole="button" className="min-h-9 justify-center rounded-full bg-input px-3 active:opacity-70">
                <Text className="font-bn text-14 text-text">{p}</Text>
              </Pressable>
            ))}
          </View>
          <Text className="mt-2 font-bn-bold text-16 text-text">Your photo (optional)</Text>
          <View className="flex-row items-center gap-3">
            {photo
              ? <Image source={{ uri: photo }} style={{ width: 72, height: 72, borderRadius: 36 }} accessibilityLabel="Your photo" />
              : <View style={{ width: 72, height: 72, borderRadius: 36 }} className="items-center justify-center bg-input"><Ionicons name="person" size={32} color={c.muted} /></View>}
            <View className="flex-1"><Button light label={photo ? "Change photo" : "Add photo"} icon="image-outline" onPress={choose} /></View>
            {!!photo && <Button light label="Remove" onPress={() => settings.set("storyPhoto", null)} />}
          </View>
          <Text className="rounded-xl bg-input p-3 font-bn text-13 text-sub">🔒 Your photo stays on this phone. It is never uploaded, only drawn on your story picture.</Text>
          <View className="mt-2 flex-row items-center gap-3 rounded-2xl bg-input p-4">
            <View className="flex-1 gap-1">
              <Text className="font-bn-bold text-16 text-text">Pause my link</Text>
              <Text className="font-bn text-13 text-muted">Nobody can send you messages while it’s paused.</Text>
            </View>
            <Switch value={profile.paused} accessibilityLabel="Pause my link" trackColor={{ true: c.accent }}
              onValueChange={(v) => setPaused(uid, v).then(() => toast(v ? "Link paused" : "Link is live again", v ? "pause" : "play"))
                .catch((e) => { console.warn(e); toast("Couldn't change it. Check your internet.", "alert-circle"); })} />
          </View>
          <Button label="Save" onPress={save} busy={busy} disabled={!clean} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** `count`: messages in the inbox now (undefined while loading); the profile counter never goes down on delete. */
function LinkHeader({ uid, profile, count }: { uid: string; profile: Profile; count?: number }) {
  const link = linkFor(profile.username);
  const photo = usePref("storyPhoto", "");
  const [editing, setEditing] = useState(false);
  const update = useUpdate();
  const { c } = useTheme();
  const card = useRef<ComponentRef<typeof View>>(null);
  const story = useStoryShare(card);
  const stat = (n: number | string, l: string) => (
    <View className="flex-1 items-center rounded-xl bg-input py-3">
      <Text className="font-bn-bold text-22 text-text">{n}</Text>
      <Text className="font-bn text-13 text-muted">{l}</Text>
    </View>
  );
  const copy = async () => { await Clipboard.setStringAsync(link); toast("Link copied", "link"); };
  return (
    <View className="gap-4 p-4">
      {update && (
        <Pressable onPress={() => Linking.openURL(update)} accessibilityRole="link"
          className="min-h-12 flex-row items-center gap-3 rounded-2xl bg-input p-4 active:opacity-70">
          <Ionicons name="arrow-down-circle" size={24} color={c.accent} importantForAccessibility="no" />
          <Text className="flex-1 font-bn-bold text-15 text-text">A new version of Gali De is out. Tap to update.</Text>
        </Pressable>
      )}
      <View className="gap-3 rounded-2xl bg-accent p-5">
        <View className="flex-row items-center justify-between">
          <Text className="font-bn text-14 text-onAccent opacity-90">Your link</Text>
          <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel="Edit your link"
            className="min-h-9 flex-row items-center gap-1 rounded-full bg-black/10 px-3 active:opacity-70">
            <Ionicons name="create-outline" size={16} color={c.onAccent} importantForAccessibility="no" />
            <Text className="font-bn-bold text-14 text-onAccent">Edit</Text>
          </Pressable>
        </View>
        <Text className="font-bn-bold text-20 text-onAccent" selectable>{link.replace(/^https?:\/\//, "")}</Text>
        <Text className="font-bn text-14 text-onAccent opacity-90">“{profile.prompt}”</Text>
        {profile.paused && (
          <View className="flex-row items-center gap-2 self-start rounded-full bg-black/20 px-3 py-1">
            <Ionicons name="pause" size={14} color={c.onAccent} importantForAccessibility="no" />
            <Text className="font-bn-bold text-13 text-onAccent">Paused: nobody can send right now</Text>
          </View>
        )}
      </View>
      <View className="flex-row items-center gap-4 rounded-2xl bg-input p-3">
        {story.preview
          ? <Image source={{ uri: story.preview }} style={{ width: 90, height: 160, borderRadius: 12 }} accessibilityLabel="Your story picture" />
          : <View style={{ width: 90, height: 160 }} className="items-center justify-center rounded-xl bg-line"><ActivityIndicator /></View>}
        <View className="flex-1 gap-2">
          <Text className="font-bn-bold text-16 text-text">Your story picture is ready</Text>
          <Text className="font-bn text-13 text-muted">Post it on your Instagram story with your link sticker, and people can send you gali.</Text>
          <Pressable onPress={() => story.showGuide(link)} accessibilityRole="button" className="min-h-11 justify-center">
            <Text className="font-bn-bold text-15 text-accent">How to share? (step by step) ›</Text>
          </Pressable>
        </View>
      </View>
      <Button label="Share to story" icon="logo-instagram" onPress={() => story.share(link)} />
      <View className="flex-row gap-3">
        <View className="flex-1"><Button light label="Copy link" icon="copy-outline" onPress={copy} /></View>
        <View className="flex-1"><Button light label="Share elsewhere" icon="share-social-outline"
          onPress={() => Share.share({ message: `${profile.prompt} 👉 ${link}` })} /></View>
      </View>
      <View className="flex-row gap-3">
        {stat(profile.counts.views, "Link views")}
        {stat(count === undefined ? "–" : count >= 200 ? "200+" : count, "Messages")}
      </View>
      <Text className="mt-2 font-bn-bold text-17 text-text" accessibilityRole="header">Messages</Text>
      {/* key: a new prompt or photo remounts the card, which re-makes the preview */}
      <StoryCard ref={card} key={`${profile.prompt}|${photo.length}`} onReady={story.makePreview} kind="ask"
        username={profile.username} prompt={profile.prompt} photo={photo || undefined} />
      {editing && <EditLink uid={uid} profile={profile} onClose={() => setEditing(false)} />}
      {story.guide}
    </View>
  );
}

function MessageRow({ m }: { m: Message }) {
  const { c } = useTheme();
  return (
    <Link href={{ pathname: "/anon/[id]", params: { id: m.id } }} asChild>
      <Pressable className="mx-4 mb-2 flex-row items-center gap-3 rounded-2xl bg-input p-4 active:opacity-70"
        accessibilityRole="link" accessibilityLabel={`${m.read ? "" : "New, "}${m.text}, ${ago(m.createdAt)}`}>
        <View className={`h-2.5 w-2.5 rounded-full ${m.read ? "" : "bg-accent"}`} />
        <View className="flex-1 gap-1">
          <Text className={`text-16 text-text ${m.read ? "font-bn" : "font-bn-bold"}`} numberOfLines={2}>{m.text}</Text>
          <Text className="font-bn text-12 text-muted">{ago(m.createdAt)}{m.reply ? " · Replied" : ""}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.muted} importantForAccessibility="no" />
      </Pressable>
    </Link>
  );
}

function InboxView({ uid, profile }: { uid: string; profile: Profile }) {
  const inbox = useInbox(uid);
  useEffect(() => { registerPush(uid, profile.fcmToken).catch(console.warn); }, [uid, profile.fcmToken]);
  useEffect(() => { upgradePrompt(uid, profile).catch(console.warn); }, [uid, profile]);
  useEffect(logDailyActive, []);
  return (
    <FlashList data={inbox ?? []} keyExtractor={(m) => m.id} renderItem={({ item }) => <MessageRow m={item} />}
      ListHeaderComponent={<LinkHeader uid={uid} profile={profile} count={inbox?.length} />}
      ListEmptyComponent={inbox && (
        <Text className="px-6 py-8 text-center font-bn text-15 text-muted">No messages yet. Put your link on your story! 🤫</Text>
      )}
      ListFooterComponent={<DeleteAccount username={profile.username} />} />
  );
}

/** At the very bottom of the inbox: deletes the link, messages and login after a confirm and a Google re-pick. */
function DeleteAccount({ username }: { username: string }) {
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      if (await deleteAccount(username)) toast("Account deleted", "checkmark-circle");
    } catch (e) {
      console.warn(e);
      const code = (e as { code?: string }).code;
      toast(code === "auth/user-mismatch" ? "Pick the same Google account you signed in with" : "Couldn't delete, please try again", "alert-circle");
    }
    setBusy(false);
  };
  const ask = () => confirmDelete("Delete your account?",
    `This deletes @${username}, your link and all your messages for good. You'll pick your Google account once more to confirm.`,
    "Delete", () => { run(); });
  return (
    <Pressable onPress={ask} disabled={busy} accessibilityRole="button" accessibilityState={{ busy }}
      className="mx-4 mb-10 mt-8 min-h-12 flex-row items-center justify-center gap-2 rounded-xl border border-line active:opacity-70">
      {busy ? <ActivityIndicator color={c.danger} /> : <Ionicons name="trash-outline" size={18} color={c.danger} importantForAccessibility="no" />}
      <Text className="font-bn-bold text-15 text-danger">{busy ? "Deleting…" : "Delete account"}</Text>
    </Pressable>
  );
}

export default function Inbox() {
  const user = useUser();
  const profile = useProfile(user?.uid);
  const { c } = useTheme();
  const logout = () => confirmDelete("Sign out?", "Sign in again to get your link and messages back.", "Sign out", () => { signOut().catch(console.warn); });

  let body;
  if (!configured) body = <Text className="p-6 font-bn text-16 text-danger">Firebase settings missing in app/.env (see .env.example).</Text>;
  else if (user === undefined || (user && profile === undefined)) body = <ActivityIndicator className="flex-1" color={c.accent} />;
  else if (!user) body = <SignedOut />;
  else if (!profile) body = <Setup uid={user.uid} />;
  else body = <InboxView uid={user.uid} profile={profile} />;

  return (
    <Screen title="Gali De" subtitle={profile ? `@${profile.username}` : undefined}
      right={user ? <HeaderBtn icon="log-out-outline" a11y="Sign out" onPress={logout} /> : undefined}>
      {body}
    </Screen>
  );
}
