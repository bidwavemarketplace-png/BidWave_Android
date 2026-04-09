import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

import { FREE_DAILY_SCAN_LIMIT } from "../constants/mockData";
import { useAuth } from "./AuthContext";
import {
  loadFavorites,
  loadHistory,
  loadUserProfile,
  removeFavorite,
  saveFavorite,
  saveScan,
  saveUserProfile,
} from "../services/firestore";
import { buildAnalysis } from "../services/pricing";
import { ProductAnalysis, ProductSource, UserProfile } from "../types";

type AnalyzeInput = {
  productName: string;
  imageUrl?: string;
  barcode?: string;
  source: ProductSource;
};

type AppContextValue = {
  loading: boolean;
  history: ProductAnalysis[];
  favorites: ProductAnalysis[];
  profile: UserProfile | null;
  scansRemaining: number;
  analyzeProduct: (input: AnalyzeInput) => Promise<ProductAnalysis>;
  toggleFavorite: (analysis: ProductAnalysis) => Promise<void>;
  isFavorite: (analysisId: string) => boolean;
  upgradeToPremium: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

const todayKey = () => new Date().toISOString().slice(0, 10);

export const AppProvider = ({ children }: React.PropsWithChildren) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<ProductAnalysis[]>([]);
  const [favorites, setFavorites] = useState<ProductAnalysis[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    if (!user?.uid) {
      setHistory([]);
      setFavorites([]);
      setProfile(null);
      return;
    }

    const bootstrap = async () => {
      setLoading(true);
      try {
        const existingProfile =
          (await loadUserProfile(user.uid)) ??
          ({
            uid: user.uid,
            email: user.email ?? "demo@resellscanner.app",
            premium: false,
            dailyScanCount: 0,
            lastScanDate: todayKey(),
          } satisfies UserProfile);

        if (existingProfile.lastScanDate !== todayKey()) {
          existingProfile.dailyScanCount = 0;
          existingProfile.lastScanDate = todayKey();
        }

        const [loadedHistory, loadedFavorites] = await Promise.all([
          loadHistory(user.uid),
          loadFavorites(user.uid),
        ]);

        setProfile(existingProfile);
        setHistory(loadedHistory);
        setFavorites(loadedFavorites);
        await saveUserProfile(existingProfile);
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, [user?.uid, user?.email]);

  const analyzeProduct = async (input: AnalyzeInput) => {
    if (!user?.uid) {
      throw new Error("User must be signed in");
    }

    const activeProfile = profile;

    if (!activeProfile) {
      throw new Error("Profile not ready");
    }

    if (!activeProfile.premium && activeProfile.dailyScanCount >= FREE_DAILY_SCAN_LIMIT) {
      throw new Error("FREE_LIMIT_REACHED");
    }

    setLoading(true);
    try {
      const analysis = await buildAnalysis(input);
      const nextProfile = {
        ...activeProfile,
        dailyScanCount: activeProfile.dailyScanCount + 1,
        lastScanDate: todayKey(),
      };

      await Promise.all([saveScan(user.uid, analysis), saveUserProfile(nextProfile)]);
      setHistory((current) => [analysis, ...current].slice(0, 50));
      setProfile(nextProfile);

      return analysis;
    } finally {
      setLoading(false);
    }
  };

  const toggleFavorite = async (analysis: ProductAnalysis) => {
    if (!user?.uid) {
      return;
    }

    const alreadyFavorite = favorites.some((item) => item.id === analysis.id);

    if (alreadyFavorite) {
      await removeFavorite(user.uid, analysis.id);
      setFavorites((current) => current.filter((item) => item.id !== analysis.id));
      return;
    }

    await saveFavorite(user.uid, analysis);
    setFavorites((current) => [analysis, ...current]);
  };

  const upgradeToPremium = async () => {
    if (!profile) {
      return;
    }

    const nextProfile = { ...profile, premium: true };
    setProfile(nextProfile);

    if (user?.uid) {
      await saveUserProfile(nextProfile);
    }
  };

  const value = useMemo(
    () => ({
      loading,
      history,
      favorites,
      profile,
      scansRemaining: profile?.premium
        ? 999
        : Math.max(FREE_DAILY_SCAN_LIMIT - (profile?.dailyScanCount ?? 0), 0),
      analyzeProduct,
      toggleFavorite,
      isFavorite: (analysisId: string) =>
        favorites.some((item) => item.id === analysisId),
      upgradeToPremium,
    }),
    [favorites, history, loading, profile],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside AppProvider");
  }

  return context;
};
