// The Gali De (anonymous inbox) section: Firebase login and the owner's profile.
// The dictionary never imports this, so it keeps working offline and logged out.
import { GoogleSignin, isSuccessResponse } from "@react-native-google-signin/google-signin";
import { initializeApp } from "firebase/app";
// @ts-expect-error getReactNativePersistence is only in firebase/auth's react-native types, which tsc doesn't pick
import { deleteUser, getReactNativePersistence, GoogleAuthProvider, initializeAuth, onAuthStateChanged, reauthenticateWithCredential, signInWithCredential, signOut as fbSignOut, type User } from "firebase/auth";
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, getFirestore, limit, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch, type Timestamp } from "firebase/firestore";
import Constants from "expo-constants";
import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as Notifications from "expo-notifications";
import Storage from "expo-sqlite/kv-store";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { settings } from "./prefs";

const env = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  site: process.env.EXPO_PUBLIC_SITE_URL,
};
/** False until app/.env is filled in (see .env.example); the tab then says so instead of crashing. */
export const configured = Object.values(env).every(Boolean);

const app = initializeApp({ apiKey: env.apiKey, projectId: env.projectId, appId: env.appId, authDomain: `${env.projectId}.firebaseapp.com` });
// The login survives app restarts in the same kv-store file as the user's settings.
const auth = initializeAuth(app, { persistence: getReactNativePersistence(Storage) });
const db = getFirestore(app);
GoogleSignin.configure({ webClientId: env.webClientId });

export type Gender = "m" | "f";
export type Profile = { username: string; gender: Gender; prompt: string; paused: boolean; fcmToken?: string; counts: { views: number; messages: number; replies: number } };

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/; // same rule as firestore.rules and the web API
export const DEFAULT_PROMPT = "Send me anonymous gali";
export const linkFor = (username: string) => `${env.site}/${username}`;

/** Google account picker → Firebase sign-in. Returns false if the user closed the picker. */
export async function signIn() {
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res) || !res.data.idToken) return false;
  await signInWithCredential(auth, GoogleAuthProvider.credential(res.data.idToken));
  return true;
}

export async function signOut() {
  await GoogleSignin.signOut();
  await fbSignOut(auth);
}

/**
 * Deletes the account for good: inbox, block list, profile, username, then the login itself.
 * Firebase only deletes a login that signed in recently, so it first asks for the Google account again;
 * that also stops anything being deleted if the user picks a different account.
 * Returns false if the user closed the account picker.
 */
export async function deleteAccount(username: string) {
  const user = auth.currentUser;
  if (!user) return false;
  await GoogleSignin.signOut(); // so the picker shows instead of silently reusing the last choice
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res) || !res.data.idToken) return false;
  await reauthenticateWithCredential(user, GoogleAuthProvider.credential(res.data.idToken)); // throws auth/user-mismatch for another account

  const uid = user.uid;
  for (const sub of ["inbox", "blocked"]) {
    const docs = (await getDocs(collection(db, "users", uid, sub))).docs;
    for (let i = 0; i < docs.length; i += 400) { // a batch holds at most 500 writes
      const b = writeBatch(db);
      docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
      await b.commit();
    }
  }
  const b = writeBatch(db);
  b.delete(doc(db, "usernames", username));
  b.delete(doc(db, "users", uid));
  await b.commit();
  settings.set("storyPhoto", null);
  await deleteUser(user);
  await GoogleSignin.signOut();
  return true;
}

/** undefined while loading, null when signed out. */
export function useUser() {
  const [user, setUser] = useState<User | null | undefined>(auth.currentUser ?? undefined);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  return user;
}

/** The signed-in user's profile, live. undefined while loading, null before they pick a username. */
export function useProfile(uid: string | undefined) {
  // Tagged with its uid, so after switching accounts the old user's profile is never shown.
  const [state, setState] = useState<{ uid: string; profile: Profile | null }>();
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(doc(db, "users", uid),
      (s) => setState({ uid, profile: s.exists() ? (s.data() as Profile) : null }),
      (e) => { console.warn(e); setState({ uid, profile: null }); });
  }, [uid]);
  return state && state.uid === uid ? state.profile : undefined;
}

/** Claims a username and creates the profile in one batch; firestore.rules make the claim first-come, once per user. */
export async function claimUsername(uid: string, username: string, gender: Gender): Promise<"ok" | "taken"> {
  if ((await getDoc(doc(db, "usernames", username))).exists()) return "taken";
  const batch = writeBatch(db);
  batch.set(doc(db, "usernames", username), { uid });
  batch.set(doc(db, "users", uid), {
    username, gender, prompt: DEFAULT_PROMPT, createdAt: serverTimestamp(), paused: false,
    counts: { views: 0, messages: 0, replies: 0 },
  });
  try {
    await batch.commit();
    logEvent("signup");
    return "ok";
  } catch (e) {
    if ((e as { code?: string }).code === "permission-denied") return "taken"; // someone claimed it between the check and the write
    throw e;
  }
}

export type Message = { id: string; text: string; createdAt: Date; read: boolean; reply?: { text: string }; ipHash?: string };

/** The owner's inbox, newest first, live. undefined while loading. */
export function useInbox(uid: string | undefined) {
  const [state, setState] = useState<{ uid: string; list: Message[] }>();
  useEffect(() => {
    if (!uid) return;
    // shortcut: newest 200 only; add paging if someone really gets more than that
    const q = query(collection(db, "users", uid, "inbox"), orderBy("createdAt", "desc"), limit(200));
    return onSnapshot(q, (s) => setState({ uid, list: s.docs.map((d) => {
      const m = d.data();
      return { id: d.id, text: m.text, read: m.read, reply: m.reply, ipHash: m.ipHash, createdAt: (m.createdAt as Timestamp | null)?.toDate() ?? new Date() };
    }) }), (e) => { console.warn(e); setState({ uid, list: [] }); });
  }, [uid]);
  return state && state.uid === uid ? state.list : undefined;
}

const msgRef = (uid: string, id: string) => doc(db, "users", uid, "inbox", id);
export const savePrompt = (uid: string, prompt: string) => updateDoc(doc(db, "users", uid), { prompt });
export const PROMPT_IDEAS = ["Send me anonymous gali", "Roast me 🔥", "Say what you really think of me", "Confess something 🤫"];
export const PROMPT_MAX = 80; // same limit as validPrompt in firestore.rules

/**
 * Story photo: picked, cropped square and shrunk on the phone, kept in local settings ("storyPhoto")
 * as a data URI. Never uploaded; StoryCard draws it as a circle.
 */
export async function pickPhoto() {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (r.canceled) return;
  const img = await ImageManipulator.ImageManipulator.manipulate(r.assets[0].uri).resize({ width: 320 }).renderAsync();
  const { base64 } = await img.saveAsync({ format: ImageManipulator.SaveFormat.JPEG, compress: 0.8, base64: true });
  settings.set("storyPhoto", `data:image/jpeg;base64,${base64}`);
}

/** Accounts made before the section went English still have the old Bangla default prompt. */
const OLD_PROMPT = "আমাকে একটা বেনামী গালি দাও";
export const upgradePrompt = (uid: string, p: Profile) =>
  p.prompt === OLD_PROMPT ? updateDoc(doc(db, "users", uid), { prompt: DEFAULT_PROMPT }) : Promise.resolve();
export const markRead = (uid: string, id: string) => updateDoc(msgRef(uid, id), { read: true });
export const saveReply = async (uid: string, id: string, text: string) => {
  await updateDoc(msgRef(uid, id), { reply: { text, at: serverTimestamp() } });
  logEvent("reply");
};
/** Blocks whoever sent this message: the send API drops their next messages without telling them. */
export const blockSender = (uid: string, ipHash: string) => setDoc(doc(db, "users", uid, "blocked", ipHash), { at: serverTimestamp() });
/** Puts a message in the /admin reports queue. */
export const reportMessage = (uid: string, m: Message) => addDoc(collection(db, "reports"), { uid, msgId: m.id, text: m.text, at: serverTimestamp() });
/** Paused links show "paused" on the send page and accept no messages. */
export const setPaused = (uid: string, paused: boolean) => updateDoc(doc(db, "users", uid), { paused });

/**
 * Day counters for /admin (signups, daily active owners, story shares, replies), sent to the web API.
 * Fire and forget: a lost count must never break the app.
 */
export type AppEvent = "signup" | "dau" | "share" | "reply";
export function logEvent(type: AppEvent) {
  fetch(`${env.site}/api/event`, { method: "POST", body: JSON.stringify({ type }) }).catch(() => {});
}
/** Counts this phone once per (local) day as an active owner. */
export function logDailyActive() {
  const day = new Date().toDateString();
  if (settings.get("activeDay") === day) return;
  settings.set("activeDay", day);
  logEvent("dau");
}

/** The site's /version.json says a newer APK exists: returns the download page URL, else null. */
export function useUpdate() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const mine = Constants.expoConfig?.android?.versionCode ?? 0;
    fetch(`${env.site}/version.json`).then((r) => r.json())
      .then((v: { versionCode: number; url: string }) => { if (v.versionCode > mine) setUrl(new URL(v.url, env.site).toString()); })
      .catch(() => {}); // offline: just don't show the banner
  }, []);
  return url;
}
export const deleteMessage = (uid: string, id: string) => deleteDoc(msgRef(uid, id));

/**
 * Registers this phone for "new message" pushes: asks permission once, then saves the FCM token on the profile.
 * Safe to call on every inbox open; it writes only when the token changed.
 */
export async function registerPush(uid: string, saved?: string) {
  if (Platform.OS !== "android") return; // shortcut: iOS push needs APNs setup; no iOS build yet
  // eslint-disable-next-line import/namespace -- AndroidImportance comes through an `export *` the lint plugin can't follow; tsc checks it
  await Notifications.setNotificationChannelAsync("anon", { name: "Anonymous messages", importance: Notifications.AndroidImportance.HIGH });
  const { granted } = await Notifications.requestPermissionsAsync();
  if (!granted) return;
  const { data } = await Notifications.getDevicePushTokenAsync();
  if (typeof data === "string" && data !== saved) await updateDoc(doc(db, "users", uid), { fcmToken: data });
}

const UNITS: [number, string][] = [[86400, "d"], [3600, "h"], [60, "m"]];
/** "just now", "5m ago", "2d ago" */
export function ago(d: Date, now = Date.now()) {
  const s = Math.max(0, (now - d.getTime()) / 1000);
  for (const [n, unit] of UNITS) if (s >= n) return `${Math.floor(s / n)}${unit} ago`;
  return "just now";
}
