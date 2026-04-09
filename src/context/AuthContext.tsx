import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  User,
} from "firebase/auth";

import { auth, firebaseEnabled } from "../config/firebase";

type AuthContextValue = {
  user: User | null;
  bootstrapping: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const MOCK_AUTH_KEY = "resell-scanner-mock-user";

export const AuthProvider = ({ children }: React.PropsWithChildren) => {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    if (firebaseEnabled && auth) {
      const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
        setUser(nextUser);
        setBootstrapping(false);
      });

      return unsubscribe;
    }

    AsyncStorage.getItem(MOCK_AUTH_KEY)
      .then((stored) => {
        if (stored) {
          setUser(JSON.parse(stored) as User);
        }
      })
      .finally(() => setBootstrapping(false));
  }, []);

  const signIn = async (email: string, password: string) => {
    if (firebaseEnabled && auth) {
      await signInWithEmailAndPassword(auth, email, password);
      return;
    }

    const mockUser = {
      uid: email.toLowerCase().replace(/[^a-z0-9]/g, "-"),
      email,
    } as User;
    await AsyncStorage.setItem(MOCK_AUTH_KEY, JSON.stringify(mockUser));
    setUser(mockUser);
  };

  const signUp = async (email: string, password: string) => {
    if (firebaseEnabled && auth) {
      await createUserWithEmailAndPassword(auth, email, password);
      return;
    }

    await signIn(email, password);
  };

  const signOut = async () => {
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
      bootstrapping,
      signIn,
      signUp,
      signOut,
    }),
    [bootstrapping, user],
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
