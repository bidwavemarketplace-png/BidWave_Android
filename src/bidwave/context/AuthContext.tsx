import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  OAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile
} from "firebase/auth";

import { auth, firebaseEnabled } from "../../config/firebase";
import {
  isPlaceholderUserProfile,
  deleteBidwaveUserProfile,
  loadBidwaveUserProfile,
  readLocalBidwaveUserProfile,
  saveBidwaveUserProfile,
  saveBidwaveUserProfileLocally,
  StoredUserProfile
} from "../services/userProfile";

export type SignUpProfile = {
  username: string;
  fullName: string;
  dateOfBirth: string;
  addressLine1: string;
  city: string;
  postalCode: string;
  country: string;
  phone: string;
};

export type EditableContactProfile = Pick<SignUpProfile, "phone" | "addressLine1" | "city" | "postalCode" | "country">;

type AuthUser = {
  uid: string;
  email: string;
  displayName?: string;
  provider: "email" | "google" | "apple" | "mock";
};

type AppleSignInInput = {
  identityToken: string;
  rawNonce: string;
  fullName?: string;
};

type AuthContextValue = {
  user: AuthUser | null;
  profile: StoredUserProfile | null;
  bootstrapping: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, profile: SignUpProfile) => Promise<void>;
  signInWithGoogle: (idToken?: string | null, accessToken?: string | null) => Promise<void>;
  signInWithApple: (input: AppleSignInInput) => Promise<void>;
  updateContactProfile: (updates: EditableContactProfile) => Promise<void>;
  updateUsername: (username: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  deleteAccount: (input?: { password?: string; googleIdToken?: string | null; googleAccessToken?: string | null }) => Promise<void>;
  signOut: () => Promise<void>;
};

const MOCK_AUTH_KEY = "bidwave-mobile-user";
const PENDING_SIGNUP_PROFILE_KEY = "bidwave-mobile-pending-signup-profile";
const AUTH_SESSION_SNAPSHOT_KEY = "bidwave-mobile-auth-session";
const BID_READINESS_KEY = "bidwave-mobile-bid-readiness";
const SELLER_READINESS_KEY = "bidwave-mobile-seller-readiness";
const STREAMING_PROFILE_KEY = "bidwave-mobile-streaming-profile";
const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const USERNAME_CHANGE_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
const ACCOUNT_DELETE_TIMEOUT_MS = 10000;

type PendingSignUpProfile = {
  email: string;
  profile: SignUpProfile;
};

const mapProvider = (providerId?: string): AuthUser["provider"] => {
  if (providerId === "google.com") {
    return "google";
  }

  if (providerId === "apple.com") {
    return "apple";
  }

  if (providerId === "password") {
    return "email";
  }

  return "mock";
};

const mapFirebaseUser = (nextUser: NonNullable<typeof auth>["currentUser"]): AuthUser | null => {
  if (!nextUser) {
    return null;
  }

  return {
    uid: nextUser.uid,
    email: nextUser.email ?? "",
    displayName: nextUser.displayName ?? undefined,
    provider: mapProvider(nextUser.providerData[0]?.providerId)
  };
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

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<StoredUserProfile | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const persistAuthSnapshot = async (nextUser: AuthUser | null) => {
    if (nextUser) {
      await AsyncStorage.setItem(AUTH_SESSION_SNAPSHOT_KEY, JSON.stringify(nextUser));
      return;
    }

    await AsyncStorage.removeItem(AUTH_SESSION_SNAPSHOT_KEY);
  };

  const cleanupLocalUserData = async (uid?: string, email?: string) => {
    const userId = uid ?? email;
    const keys = [
      MOCK_AUTH_KEY,
      PENDING_SIGNUP_PROFILE_KEY,
      AUTH_SESSION_SNAPSHOT_KEY,
      STREAMING_PROFILE_KEY
    ];

    if (userId) {
      keys.push(`bidwave-mobile-user-profile:${userId}`);
      keys.push(`${BID_READINESS_KEY}:${userId}`);
      keys.push(`${SELLER_READINESS_KEY}:${userId}`);
    }

    await AsyncStorage.multiRemove(keys);
  };

  const consumePendingSignUpProfile = async (email: string) => {
    const stored = await AsyncStorage.getItem(PENDING_SIGNUP_PROFILE_KEY);
    if (!stored) {
      return null;
    }

    const pending = JSON.parse(stored) as PendingSignUpProfile;
    if (pending.email.trim().toLowerCase() !== email.trim().toLowerCase()) {
      return null;
    }

    await AsyncStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
    return pending.profile;
  };

  const hydrateProfile = async (uid: string) => {
    try {
      const firebaseUser = auth?.currentUser;
      const localProfile = await readLocalBidwaveUserProfile(uid);
      const fallbackUsername = firebaseUser?.displayName?.trim() ?? "";

      if (localProfile && !isPlaceholderUserProfile(localProfile)) {
        setProfile(localProfile);
        if (localProfile.username.trim()) {
          setUser((current) =>
            current && current.uid === uid
              ? {
                  ...current,
                  displayName: localProfile.username.trim()
                }
              : current
          );
        }
      } else if (fallbackUsername) {
        setUser((current) =>
          current && current.uid === uid
            ? {
                ...current,
                displayName: fallbackUsername
              }
            : current
        );
      }

      let loadedProfile = await loadBidwaveUserProfile(uid);

      if (loadedProfile && isPlaceholderUserProfile(loadedProfile) && firebaseUser?.displayName?.trim() && firebaseUser.displayName.trim() !== loadedProfile.username) {
        loadedProfile = {
          username: firebaseUser.displayName.trim(),
          fullName: loadedProfile.fullName,
          dateOfBirth: loadedProfile.dateOfBirth,
          addressLine1: loadedProfile.addressLine1,
          city: loadedProfile.city,
          postalCode: loadedProfile.postalCode,
          country: loadedProfile.country,
          phone: loadedProfile.phone,
          uid: loadedProfile.uid,
          email: loadedProfile.email,
          updatedAt: new Date().toISOString()
        };
        await saveBidwaveUserProfile(loadedProfile);
      }

      if (!loadedProfile && firebaseUser?.email) {
        const pendingProfile = await consumePendingSignUpProfile(firebaseUser.email);
        if (pendingProfile) {
          loadedProfile = {
            ...pendingProfile,
            uid,
            email: firebaseUser.email,
            updatedAt: new Date().toISOString()
          };
          await saveBidwaveUserProfile(loadedProfile);
        }
      }

      if (!loadedProfile && firebaseUser?.email) {
        if (fallbackUsername) {
          loadedProfile = {
            username: fallbackUsername,
            fullName: "",
            dateOfBirth: "",
            addressLine1: "",
            city: "",
            postalCode: "",
            country: "",
            phone: "",
            uid,
            email: firebaseUser.email,
            updatedAt: new Date().toISOString()
          };
          await saveBidwaveUserProfile(loadedProfile);
        }
      }

      setProfile(loadedProfile);
      if (loadedProfile?.username?.trim()) {
        setUser((current) =>
          current && current.uid === uid
            ? {
                ...current,
                displayName: loadedProfile.username.trim()
              }
            : current
        );
      }
    } catch {
      setProfile(null);
    }
  };

  const buildFallbackProfile = (
    uid: string,
    email: string,
    username: string,
    currentProfile?: Partial<StoredUserProfile> | null
  ): StoredUserProfile => ({
    username,
    fullName: currentProfile?.fullName ?? "",
    dateOfBirth: currentProfile?.dateOfBirth ?? "",
    addressLine1: currentProfile?.addressLine1 ?? "",
    city: currentProfile?.city ?? "",
    postalCode: currentProfile?.postalCode ?? "",
    country: currentProfile?.country ?? "",
    phone: currentProfile?.phone ?? "",
    usernameChangedAt: currentProfile?.usernameChangedAt,
    uid,
    email,
    updatedAt: new Date().toISOString()
  });

  const applyFirebaseUser = async (
    firebaseUser: NonNullable<NonNullable<typeof auth>["currentUser"]>,
    loadedProfile?: StoredUserProfile | null
  ) => {
    const nextUser = mapFirebaseUser(firebaseUser);
    setUser(nextUser);
    await persistAuthSnapshot(nextUser);

    const username = loadedProfile?.username?.trim() || firebaseUser.displayName?.trim() || nextUser?.displayName?.trim() || "";
    if (loadedProfile) {
      setProfile(loadedProfile);
    } else if (username && firebaseUser.email) {
      const fallbackProfile = buildFallbackProfile(firebaseUser.uid, firebaseUser.email, username);
      setProfile(fallbackProfile);
      await saveBidwaveUserProfileLocally(fallbackProfile);
    } else {
      setProfile(null);
    }
  };

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    Promise.resolve()
      .then(async () => {
        if (firebaseEnabled && auth) {
          const firebaseAuth = auth;
          const storedSession = await AsyncStorage.getItem(AUTH_SESSION_SNAPSHOT_KEY);
          const cachedUser = storedSession ? (JSON.parse(storedSession) as AuthUser) : null;

          if (active && cachedUser) {
            setUser(cachedUser);
            setBootstrapping(false);
            void hydrateProfile(cachedUser.uid);
          }

          unsubscribe = onAuthStateChanged(firebaseAuth, async (nextUser) => {
            if (!active) {
              return;
            }

            const mappedUser = mapFirebaseUser(nextUser);
            setUser(mappedUser);
            void persistAuthSnapshot(mappedUser);
            setBootstrapping(false);

            if (nextUser) {
              void hydrateProfile(nextUser.uid);
            } else if (active) {
              setProfile(null);
            }
          });

          try {
            if (typeof firebaseAuth.authStateReady === "function") {
              await firebaseAuth.authStateReady();
            }
          } catch {
            // Fall back to the auth listener and cached session.
          }

          if (!active) {
            return;
          }

          if (firebaseAuth.currentUser) {
            const currentUser = firebaseAuth.currentUser;
            await applyFirebaseUser(currentUser);
            void hydrateProfile(currentUser.uid);
          } else if (!cachedUser) {
            setProfile(null);
          }

          setBootstrapping(false);

          return;
        }

        return AsyncStorage.getItem(MOCK_AUTH_KEY)
          .then(async (stored) => {
            if (stored) {
              const nextUser = JSON.parse(stored) as AuthUser;
              setUser(nextUser);
              void hydrateProfile(nextUser.uid);
            }
          })
          .finally(() => {
            if (active) {
              setBootstrapping(false);
            }
          });
      })
      .catch(() => {
        if (active) {
          setBootstrapping(false);
        }
      });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  const updateContactProfile = async (updates: EditableContactProfile) => {
    if (!user) {
      throw new Error("No active profile to update.");
    }

    const nextProfile: StoredUserProfile = {
      username: profile?.username ?? user.displayName ?? "",
      fullName: profile?.fullName ?? "",
      dateOfBirth: profile?.dateOfBirth ?? "",
      uid: user.uid,
      email: user.email,
      ...profile,
      ...updates,
      updatedAt: new Date().toISOString()
    };

    await saveBidwaveUserProfile(nextProfile);
    setProfile(nextProfile);
  };

  const updateUsername = async (username: string) => {
    if (!user) {
      throw new Error("No active profile to update.");
    }

    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      throw new Error("Username cannot be empty.");
    }

    const changedAtTimestamp = Date.parse(profile?.usernameChangedAt ?? "");
    if (!Number.isNaN(changedAtTimestamp) && changedAtTimestamp + USERNAME_CHANGE_COOLDOWN_MS > Date.now()) {
      throw new Error("Username can be changed only once every 14 days.");
    }

    const nextProfile: StoredUserProfile = {
      username: trimmedUsername,
      fullName: profile?.fullName ?? "",
      dateOfBirth: profile?.dateOfBirth ?? "",
      addressLine1: profile?.addressLine1 ?? "",
      city: profile?.city ?? "",
      postalCode: profile?.postalCode ?? "",
      country: profile?.country ?? "",
      phone: profile?.phone ?? "",
      uid: user.uid,
      email: user.email,
      updatedAt: new Date().toISOString(),
      usernameChangedAt: new Date().toISOString()
    };

    setProfile(nextProfile);
    setUser((current) =>
      current
        ? {
            ...current,
            displayName: trimmedUsername
          }
        : current
    );
    await saveBidwaveUserProfileLocally(nextProfile);

    try {
      if (firebaseEnabled && auth?.currentUser) {
        await Promise.race([
          updateProfile(auth.currentUser, { displayName: trimmedUsername }),
          new Promise((_, reject) => setTimeout(() => reject(new Error("Timed out")), 8000))
        ]);
      }
    } catch {
      // Keep the local username change even if the remote auth profile update is slow.
    }

    try {
      await saveBidwaveUserProfile(nextProfile);
    } catch {
      // Keep the local username change even if Firestore sync is slow.
    }
  };

  const signIn = async (email: string, password: string) => {
    if (firebaseEnabled && auth) {
      const result = await signInWithEmailAndPassword(auth, email, password);
      await applyFirebaseUser(result.user);
      void hydrateProfile(result.user.uid);
      return;
    }

    const nextUser: AuthUser = {
      uid: email.toLowerCase().replace(/[^a-z0-9]/g, "-"),
      email,
      provider: "mock"
    };
    await AsyncStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(nextUser));
    const loadedProfile = await loadBidwaveUserProfile(nextUser.uid);
    setProfile(loadedProfile);
    setUser(nextUser);
  };

  const signUp = async (email: string, password: string, profile: SignUpProfile) => {
    await AsyncStorage.setItem(
      PENDING_SIGNUP_PROFILE_KEY,
      JSON.stringify({
        email,
        profile
      } satisfies PendingSignUpProfile)
    );

    if (firebaseEnabled && auth) {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const preferredDisplayName = profile.username.trim() || profile.fullName.trim();
      if (preferredDisplayName) {
        await updateProfile(credential.user, { displayName: preferredDisplayName });
      }
      const nextProfile: StoredUserProfile = {
        ...profile,
        uid: credential.user.uid,
        email,
        updatedAt: new Date().toISOString()
      };
      await saveBidwaveUserProfile(nextProfile);
      await applyFirebaseUser(credential.user, nextProfile);
      await AsyncStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
      return;
    }

    const nextUser: AuthUser = {
      uid: email.toLowerCase().replace(/[^a-z0-9]/g, "-"),
      email,
      displayName: profile.username.trim() || profile.fullName.trim() || undefined,
      provider: "mock"
    };
    await AsyncStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(nextUser));
    const nextProfile: StoredUserProfile = {
      ...profile,
      uid: nextUser.uid,
      email,
      updatedAt: new Date().toISOString()
    };
    await saveBidwaveUserProfile(nextProfile);
    setProfile(nextProfile);
    setUser(nextUser);
    await AsyncStorage.removeItem(PENDING_SIGNUP_PROFILE_KEY);
  };

  const signInWithGoogle = async (idToken?: string | null, accessToken?: string | null) => {
    if (firebaseEnabled && auth) {
      if (!idToken && !accessToken) {
        throw new Error("Google sign-in token missing.");
      }

      const credential = GoogleAuthProvider.credential(idToken ?? undefined, accessToken ?? undefined);
      const result = await signInWithCredential(auth, credential);
      let loadedProfile = await loadBidwaveUserProfile(result.user.uid);
      if (!loadedProfile && result.user.email) {
        const fallbackUsername = result.user.displayName?.trim() || result.user.email.split("@")[0] || "";
        if (fallbackUsername) {
          loadedProfile = buildFallbackProfile(result.user.uid, result.user.email, fallbackUsername);
          await saveBidwaveUserProfile(loadedProfile);
        }
      }
      await applyFirebaseUser(result.user, loadedProfile);
      return;
    }

    const nextUser: AuthUser = {
      uid: "mock-google-user",
      email: "google@bidwave.app",
      displayName: "Google bidder",
      provider: "google"
    };
    await AsyncStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(nextUser));
    setProfile(null);
    setUser(nextUser);
  };

  const signInWithApple = async ({ identityToken, rawNonce, fullName }: AppleSignInInput) => {
    if (firebaseEnabled && auth) {
      const provider = new OAuthProvider("apple.com");
      const credential = provider.credential({
        idToken: identityToken,
        rawNonce
      });
      const result = await signInWithCredential(auth, credential);

      if (fullName && !result.user.displayName) {
        await updateProfile(result.user, { displayName: fullName });
      }

      let loadedProfile = await loadBidwaveUserProfile(result.user.uid);
      if (!loadedProfile && result.user.email) {
        const fallbackUsername = result.user.displayName?.trim() || fullName?.trim() || result.user.email.split("@")[0] || "";
        if (fallbackUsername) {
          loadedProfile = buildFallbackProfile(result.user.uid, result.user.email, fallbackUsername);
          await saveBidwaveUserProfile(loadedProfile);
        }
      }
      await applyFirebaseUser(result.user, loadedProfile);

      return;
    }

    const nextUser: AuthUser = {
      uid: "mock-apple-user",
      email: "apple@bidwave.app",
      displayName: fullName || "Apple bidder",
      provider: "apple"
    };
    await AsyncStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(nextUser));
    setProfile(null);
    setUser(nextUser);
  };

  const resetPassword = async (email: string) => {
    if (firebaseEnabled && auth) {
      await sendPasswordResetEmail(auth, email);
      return;
    }

    throw new Error("Password reset is available only when Firebase auth is enabled.");
  };

  const deleteAccount = async (input?: { password?: string; googleIdToken?: string | null; googleAccessToken?: string | null }) => {
    if (firebaseEnabled && auth?.currentUser) {
      const currentUser = auth.currentUser;
      const uid = currentUser.uid;
      const email = currentUser.email ?? "";

      if (input?.password && email) {
        const credential = EmailAuthProvider.credential(email, input.password);
        await withTimeout(reauthenticateWithCredential(currentUser, credential), ACCOUNT_DELETE_TIMEOUT_MS);
      } else if (input?.googleIdToken || input?.googleAccessToken) {
        const credential = GoogleAuthProvider.credential(input.googleIdToken ?? undefined, input.googleAccessToken ?? undefined);
        await withTimeout(reauthenticateWithCredential(currentUser, credential), ACCOUNT_DELETE_TIMEOUT_MS);
      }

      await withTimeout(deleteUser(currentUser), ACCOUNT_DELETE_TIMEOUT_MS);
      await cleanupLocalUserData(uid, email);
      setProfile(null);
      setUser(null);
      await persistAuthSnapshot(null);

      try {
        await withTimeout(deleteBidwaveUserProfile(uid), ACCOUNT_DELETE_TIMEOUT_MS);
      } catch {
        // Best effort cleanup after auth deletion.
      }
      return;
    }

    const uid = user?.uid;
    const email = user?.email;
    await cleanupLocalUserData(uid, email);
    setProfile(null);
    setUser(null);
  };

  const signOut = async () => {
    setProfile(null);
    await persistAuthSnapshot(null);

    if (firebaseEnabled && auth) {
      await firebaseSignOut(auth);
      return;
    }

    await AsyncStorage.removeItem(MOCK_AUTH_KEY);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      profile,
      bootstrapping,
      signIn,
      signUp,
      signInWithGoogle,
      signInWithApple,
      updateContactProfile,
      updateUsername,
      resetPassword,
      deleteAccount,
      signOut
    }),
    [bootstrapping, profile, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
};
