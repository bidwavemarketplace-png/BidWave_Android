import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

import { db, firebaseEnabled } from "../config/firebase";
import { ProductAnalysis, UserProfile } from "../types";

const PROFILE_PREFIX = "resell-scanner-profile";
const HISTORY_PREFIX = "resell-scanner-history";
const FAVORITES_PREFIX = "resell-scanner-favorites";

const keyFor = (prefix: string, uid: string) => `${prefix}:${uid}`;

export const saveUserProfile = async (profile: UserProfile) => {
  await AsyncStorage.setItem(keyFor(PROFILE_PREFIX, profile.uid), JSON.stringify(profile));

  if (firebaseEnabled && db) {
    await setDoc(doc(db, "users", profile.uid), profile, { merge: true });
  }
};

export const loadUserProfile = async (uid: string): Promise<UserProfile | null> => {
  const local = await AsyncStorage.getItem(keyFor(PROFILE_PREFIX, uid));
  return local ? (JSON.parse(local) as UserProfile) : null;
};

export const saveScan = async (uid: string, analysis: ProductAnalysis) => {
  const history = await loadHistory(uid);
  const updated = [analysis, ...history].slice(0, 50);
  await AsyncStorage.setItem(keyFor(HISTORY_PREFIX, uid), JSON.stringify(updated));

  if (firebaseEnabled && db) {
    await setDoc(doc(db, "users", uid, "history", analysis.id), analysis);
  }
};

export const loadHistory = async (uid: string): Promise<ProductAnalysis[]> => {
  const local = await AsyncStorage.getItem(keyFor(HISTORY_PREFIX, uid));
  const parsed = local ? (JSON.parse(local) as ProductAnalysis[]) : [];

  if (!firebaseEnabled || !db) {
    return parsed;
  }

  try {
    const snapshot = await getDocs(
      query(collection(db, "users", uid, "history"), orderBy("createdAt", "desc")),
    );
    if (snapshot.empty) {
      return parsed;
    }

    return snapshot.docs.map((entry) => entry.data() as ProductAnalysis);
  } catch {
    return parsed;
  }
};

export const saveFavorite = async (uid: string, analysis: ProductAnalysis) => {
  const favorites = await loadFavorites(uid);
  const next = [analysis, ...favorites.filter((item) => item.id !== analysis.id)];
  await AsyncStorage.setItem(keyFor(FAVORITES_PREFIX, uid), JSON.stringify(next));

  if (firebaseEnabled && db) {
    await setDoc(doc(db, "users", uid, "favorites", analysis.id), analysis);
  }
};

export const removeFavorite = async (uid: string, analysisId: string) => {
  const favorites = await loadFavorites(uid);
  const next = favorites.filter((item) => item.id !== analysisId);
  await AsyncStorage.setItem(keyFor(FAVORITES_PREFIX, uid), JSON.stringify(next));

  if (firebaseEnabled && db) {
    await deleteDoc(doc(db, "users", uid, "favorites", analysisId));
  }
};

export const loadFavorites = async (uid: string): Promise<ProductAnalysis[]> => {
  const local = await AsyncStorage.getItem(keyFor(FAVORITES_PREFIX, uid));
  return local ? (JSON.parse(local) as ProductAnalysis[]) : [];
};
