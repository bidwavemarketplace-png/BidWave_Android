import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";

import { db, firebaseEnabled } from "../../config/firebase";
import { SignUpProfile } from "../context/AuthContext";

export type StoredUserProfile = SignUpProfile & {
  uid: string;
  email: string;
  updatedAt: string;
  usernameChangedAt?: string;
};

const PROFILE_PREFIX = "bidwave-mobile-user-profile";
const PLACEHOLDER_USERNAME = "CardCellar CZ";
const REMOTE_PROFILE_TIMEOUT_MS = 8000;

const keyForProfile = (uid: string) => `${PROFILE_PREFIX}:${uid}`;

const sanitizeProfileForStorage = (profile: StoredUserProfile): StoredUserProfile => {
  const entries = Object.entries(profile).filter(([, value]) => value !== undefined);
  return Object.fromEntries(entries) as StoredUserProfile;
};

const withTimeout = async <T,>(promise: Promise<T>, timeoutMs: number) => {
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timeoutHandle = setTimeout(() => reject(new Error("Timed out")), timeoutMs);
      })
    ]);
  } finally {
    if (timeoutHandle) {
      clearTimeout(timeoutHandle);
    }
  }
};

const countFilledProfileFields = (profile: StoredUserProfile | null) => {
  if (!profile) {
    return 0;
  }

  return [
    profile.username,
    profile.fullName,
    profile.dateOfBirth,
    profile.addressLine1,
    profile.city,
    profile.postalCode,
    profile.country,
    profile.phone
  ].filter((value) => value.trim().length > 0).length;
};

export const isPlaceholderUserProfile = (profile: StoredUserProfile | null) => {
  if (!profile) {
    return false;
  }

  return (
    profile.username.trim() === PLACEHOLDER_USERNAME &&
    !profile.fullName.trim() &&
    !profile.dateOfBirth.trim() &&
    !profile.addressLine1.trim() &&
    !profile.city.trim() &&
    !profile.postalCode.trim() &&
    !profile.country.trim() &&
    !profile.phone.trim()
  );
};

export const saveBidwaveUserProfile = async (profile: StoredUserProfile) => {
  const sanitizedProfile = sanitizeProfileForStorage(profile);
  await AsyncStorage.setItem(keyForProfile(profile.uid), JSON.stringify(sanitizedProfile));

  if (firebaseEnabled && db) {
    await withTimeout(
      setDoc(doc(db, "users", sanitizedProfile.uid), sanitizedProfile, { merge: true }),
      REMOTE_PROFILE_TIMEOUT_MS
    );
  }
};

export const saveBidwaveUserProfileLocally = async (profile: StoredUserProfile) => {
  const sanitizedProfile = sanitizeProfileForStorage(profile);
  await AsyncStorage.setItem(keyForProfile(sanitizedProfile.uid), JSON.stringify(sanitizedProfile));
};

export const readLocalBidwaveUserProfile = async (uid: string): Promise<StoredUserProfile | null> => {
  const local = await AsyncStorage.getItem(keyForProfile(uid));
  return local ? (JSON.parse(local) as StoredUserProfile) : null;
};

export const deleteBidwaveUserProfile = async (uid: string) => {
  await AsyncStorage.removeItem(keyForProfile(uid));

  if (firebaseEnabled && db) {
    await deleteDoc(doc(db, "users", uid));
  }
};

const mergeProfiles = (local: StoredUserProfile | null, remote: StoredUserProfile | null) => {
  if (!local) {
    return remote;
  }

  if (!remote) {
    return local;
  }

  const localTimestamp = Date.parse(local.updatedAt || "") || 0;
  const remoteTimestamp = Date.parse(remote.updatedAt || "") || 0;
  const localScore = countFilledProfileFields(local);
  const remoteScore = countFilledProfileFields(remote);

  if (isPlaceholderUserProfile(remote) && !isPlaceholderUserProfile(local)) {
    return local;
  }

  if (isPlaceholderUserProfile(local) && !isPlaceholderUserProfile(remote)) {
    return remote;
  }

  if (localTimestamp > remoteTimestamp) {
    return {
      ...remote,
      ...local
    };
  }

  if (remoteTimestamp > localTimestamp) {
    return {
      ...local,
      ...remote
    };
  }

  if (localScore >= remoteScore) {
    return {
      ...remote,
      ...local
    };
  }

  return {
    ...local,
    ...remote
  };
};

export const loadBidwaveUserProfile = async (uid: string): Promise<StoredUserProfile | null> => {
  const parsedLocal = await readLocalBidwaveUserProfile(uid);

  if (!firebaseEnabled || !db) {
    return parsedLocal;
  }

  try {
    const snapshot = await getDoc(doc(db, "users", uid));
    if (snapshot.exists()) {
      const remote = snapshot.data() as StoredUserProfile;
      const merged = mergeProfiles(parsedLocal, remote);
      if (merged) {
        const sanitizedMerged = sanitizeProfileForStorage(merged);
        await AsyncStorage.setItem(keyForProfile(uid), JSON.stringify(sanitizedMerged));
        if (JSON.stringify(merged) !== JSON.stringify(remote)) {
          await setDoc(doc(db, "users", uid), sanitizedMerged, { merge: true });
        }
      }
      return merged;
    }
  } catch {
    return parsedLocal;
  }

  return parsedLocal;
};
