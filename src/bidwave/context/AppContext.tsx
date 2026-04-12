import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

import {
  getLocalizedChatMessages,
  getLocalizedLiveShows,
  localizeOrderForLocale,
  localizeShowForLocale,
  sellerSummary as mockSellerSummary
} from "../data/mockData";
import { translations } from "../i18n/translations";
import { useAuth } from "./AuthContext";
import { findShippingLabel, normalizeCardSummary } from "../data/bidReadinessOptions";
import {
  cancelScheduledNotification,
  ensureNotificationPermission,
  getExpoPushToken,
  sendDirectMessageNotification,
  sendFavoriteKeywordNotification,
  scheduleShowReminderNotification,
  sendShowLiveNowNotification
} from "../lib/notifications";
import { isPlaceholderUserProfile, saveBidwaveUserProfile } from "../services/userProfile";
import {
  addQueueItemFromApi,
  cancelShowFromApi,
  createBuyNowListingFromApi,
  createShowFromApi,
  closeAuctionForSettlement,
  deleteBuyNowListingFromApi,
  deleteMaxBidFromApi,
  endStreamFromApi,
  getBidReadinessFromApi,
  getApiBaseUrl,
  listBuyNowListingsFromApi,
  listMaxBidsFromApi,
  getOrdersFromApi,
  listSellerChatThreadSummariesFromApi,
  listSellerConversationFromApi,
  registerPushTokenWithApi,
  getShowFromApi,
  getShowsFromApi,
  getStreamingCredentialsFromApi,
  placeBidFromApiAsUser,
  moveQueueItemFromApi,
  searchCatalogFromApi,
  sendSellerMessageToApi,
  settleAuctionFromApiAsUser,
  saveMaxBidToApi,
  saveBidReadinessToApi,
  startStreamFromApi,
  startNextAuctionFromApi,
  toggleShowLikeInApi,
  updateShowFromApi
} from "../lib/api";
import {
  ApiStatus,
  AppCurrency,
  AuctionSettlementResult,
  BuyNowListing,
  BuyerBidReadinessInput,
  BuyerBidReadinessProfile,
  CatalogSearchResult,
  ChatMessage,
  CreateShowInput,
  FavoriteProduct,
  FavoriteSeller,
  FavoriteLotKeyword,
  LiveShow,
  Locale,
  Order,
  PlaceBidResult,
  QueueItemInput,
  ScheduledShowReminder,
  SellerChatThreadSummary,
  SellerProfileMessage,
  SellerReadinessInput,
  SellerReadinessProfile,
  SellerSummary,
  StreamingCredentials,
  StreamingProfile
} from "../types";

type AppContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => Promise<void>;
  currency: AppCurrency;
  setCurrency: (currency: AppCurrency) => Promise<void>;
  t: (key: string) => string;
  apiStatus: ApiStatus;
  apiBaseUrl: string;
  refreshRemoteData: () => Promise<void>;
  refreshShow: (showId: string) => Promise<void>;
  bidReadiness: BuyerBidReadinessProfile;
  saveBidReadiness: (input: BuyerBidReadinessInput, userId?: string) => Promise<BuyerBidReadinessProfile>;
  sellerReadiness: SellerReadinessProfile;
  saveSellerReadiness: (input: SellerReadinessInput, userId?: string) => Promise<SellerReadinessProfile>;
  favoriteLotKeywords: FavoriteLotKeyword[];
  addFavoriteLotKeyword: (value: string) => Promise<void>;
  removeFavoriteLotKeyword: (id: string) => Promise<void>;
  favoriteSellers: FavoriteSeller[];
  favoriteProducts: FavoriteProduct[];
  buyNowListings: BuyNowListing[];
  addBuyNowListing: (input: { title: string; price: number; currency: AppCurrency; imageUrl?: string }) => Promise<void>;
  removeBuyNowListing: (id: string) => Promise<void>;
  getBuyNowListingsForSeller: (sellerName: string) => BuyNowListing[];
  toggleFavoriteSeller: (sellerName: string) => Promise<void>;
  isFavoriteSeller: (sellerName: string) => boolean;
  toggleFavoriteProduct: (product: BuyNowListing) => Promise<void>;
  isFavoriteProduct: (productId: string) => boolean;
  buyNowProduct: (productId: string) => Promise<void>;
  getSellerConversation: (sellerName: string) => SellerProfileMessage[];
  getSellerChatThreadSummaries: () => SellerChatThreadSummary[];
  refreshSellerConversation: (sellerName: string) => Promise<void>;
  refreshSellerChatThreads: () => Promise<void>;
  sendSellerMessage: (sellerName: string, text: string) => Promise<void>;
  getShowLikeCount: (showId: string) => number;
  isShowLiked: (showId: string) => boolean;
  toggleShowLike: (showId: string) => Promise<void>;
  getMaxBid: (showId: string, itemId: string) => number | undefined;
  saveMaxBid: (showId: string, itemId: string, amount: number) => Promise<void>;
  clearMaxBid: (showId: string, itemId: string) => Promise<void>;
  isShowReminderEnabled: (showId: string) => boolean;
  toggleShowReminder: (show: LiveShow) => Promise<boolean>;
  placeBid: (showId: string, amount: number) => Promise<PlaceBidResult>;
  closeAuctionAndSettleWinner: (showId: string) => Promise<AuctionSettlementResult>;
  settleAuctionWinner: (showId: string) => Promise<AuctionSettlementResult>;
  createShow: (input: CreateShowInput) => Promise<LiveShow>;
  updateShow: (input: { showId: string; title: string; description: string; scheduledFor: string }) => Promise<void>;
  addQueueItem: (showId: string, input: QueueItemInput) => Promise<void>;
  moveQueueItem: (showId: string, itemId: string, direction: "up" | "down") => Promise<void>;
  cancelShow: (showId: string) => Promise<void>;
  startStream: (showId: string) => Promise<void>;
  startNextAuction: (showId: string) => Promise<void>;
  endStream: (showId: string) => Promise<void>;
  markShowLive: (showId: string) => void;
  searchCatalog: (query: string) => Promise<CatalogSearchResult[]>;
  managedShowId?: string;
  activeLiveShowId?: string;
  setManagedShow: (showId: string) => void;
  streamingProfile: StreamingProfile;
  saveStreamingProfile: (input: Partial<StreamingProfile>) => Promise<void>;
  clearStreamingProfile: () => Promise<void>;
  generateStreamingCredentials: (showId: string) => Promise<StreamingCredentials>;
  getChatMessages: (showId: string) => ChatMessage[];
  sendChatMessage: (showId: string, text: string) => void;
  shows: LiveShow[];
  orders: Order[];
  sellerSummary: SellerSummary;
  currentBuyerName: string;
  currentProfileName: string;
  getShowById: (showId: string) => LiveShow | undefined;
};

const LOCALE_KEY = "bidwave-mobile-locale";
const CURRENCY_KEY = "bidwave-mobile-currency";
const BID_READINESS_KEY = "bidwave-mobile-bid-readiness";
const SELLER_READINESS_KEY = "bidwave-mobile-seller-readiness";
const STREAMING_PROFILE_KEY = "bidwave-mobile-streaming-profile";
const MAX_BIDS_KEY = "bidwave-mobile-max-bids";
const SHOW_REMINDERS_KEY = "bidwave-mobile-show-reminders";
const FAVORITE_KEYWORDS_KEY = "bidwave-mobile-favorite-keywords";
const BUY_NOW_ITEMS_KEY = "bidwave-mobile-buy-now-items";
const SHOW_LIKE_COUNTS_KEY = "bidwave-mobile-show-like-counts";
const LIKED_SHOWS_KEY = "bidwave-mobile-liked-shows";
const KEYWORD_MATCH_NOTIFICATIONS_KEY = "bidwave-mobile-keyword-match-notifications";
const FAVORITE_SELLERS_KEY = "bidwave-mobile-favorite-sellers";
const FAVORITE_PRODUCTS_KEY = "bidwave-mobile-favorite-products";
const SELLER_CHAT_THREADS_KEY = "bidwave-mobile-seller-chat-threads";
const DIRECT_CHAT_PENDING_NOTIFICATIONS_KEY = "bidwave-mobile-direct-chat-pending";
const DIRECT_CHAT_SEEN_MESSAGES_KEY = "bidwave-mobile-direct-chat-seen";
const AppContext = createContext<AppContextValue | undefined>(undefined);

const bidReadinessKeyForUser = (userId?: string) =>
  userId ? `${BID_READINESS_KEY}:${userId}` : BID_READINESS_KEY;
const sellerReadinessKeyForUser = (userId?: string) =>
  userId ? `${SELLER_READINESS_KEY}:${userId}` : SELLER_READINESS_KEY;
const maxBidsKeyForUser = (userId?: string) => (userId ? `${MAX_BIDS_KEY}:${userId}` : MAX_BIDS_KEY);
const showRemindersKeyForUser = (userId?: string) =>
  userId ? `${SHOW_REMINDERS_KEY}:${userId}` : SHOW_REMINDERS_KEY;
const favoriteKeywordsKeyForUser = (userId?: string) =>
  userId ? `${FAVORITE_KEYWORDS_KEY}:${userId}` : FAVORITE_KEYWORDS_KEY;
const favoriteSellersKeyForUser = (userId?: string) =>
  userId ? `${FAVORITE_SELLERS_KEY}:${userId}` : FAVORITE_SELLERS_KEY;
const favoriteProductsKeyForUser = (userId?: string) =>
  userId ? `${FAVORITE_PRODUCTS_KEY}:${userId}` : FAVORITE_PRODUCTS_KEY;
const showLikeCountsKeyForUser = (userId?: string) =>
  userId ? `${SHOW_LIKE_COUNTS_KEY}:${userId}` : SHOW_LIKE_COUNTS_KEY;
const likedShowsKeyForUser = (userId?: string) => (userId ? `${LIKED_SHOWS_KEY}:${userId}` : LIKED_SHOWS_KEY);
const keywordMatchNotificationsKeyForUser = (userId?: string) =>
  userId ? `${KEYWORD_MATCH_NOTIFICATIONS_KEY}:${userId}` : KEYWORD_MATCH_NOTIFICATIONS_KEY;

type MaxBidMap = Record<string, number>;
type ShowReminderMap = Record<string, ScheduledShowReminder>;
type FavoriteKeywordMap = FavoriteLotKeyword[];
type FavoriteSellerMap = FavoriteSeller[];
type FavoriteProductMap = FavoriteProduct[];
type SellerChatThreadMap = Record<string, SellerProfileMessage[]>;
type ShowLikeCountMap = Record<string, number>;
type LikedShowMap = Record<string, true>;
type KeywordNotificationMatchMap = Record<string, true>;
type DirectChatPendingNotificationMap = Record<
  string,
  Array<{
    from: string;
    text: string;
    createdAt: string;
  }>
>;

const buyNowItemsKeyForSeller = (sellerName: string) => `${BUY_NOW_ITEMS_KEY}:${sellerName}`;
const normalizeProfileName = (value: string) => value.trim().toLowerCase();
const getDirectThreadKey = (left: string, right: string) =>
  [normalizeProfileName(left), normalizeProfileName(right)].sort().join("::");
const getThreadParticipants = (threadKey: string) => threadKey.split("::").filter(Boolean);
const getCounterpartFromThread = (threadKey: string, profileName: string) =>
  getThreadParticipants(threadKey).find((name) => name !== normalizeProfileName(profileName));

const loadAllBuyNowListingsFromStorage = async () => {
  const keys = await AsyncStorage.getAllKeys();
  const buyNowKeys = keys.filter((key) => key.startsWith(`${BUY_NOW_ITEMS_KEY}:`));
  if (buyNowKeys.length === 0) {
    return [] as BuyNowListing[];
  }

  const entries = await AsyncStorage.multiGet(buyNowKeys);

  return entries.flatMap(([key, value]) => {
    if (!value) {
      return [];
    }

    try {
      const parsed = JSON.parse(value) as Array<{
        id: string;
        title: string;
        price: number;
        currency: AppCurrency;
        imageUri?: string;
        imageUrl?: string;
        createdAt: string;
        sellerName?: string;
      }>;
      const sellerName = key.slice(`${BUY_NOW_ITEMS_KEY}:`.length);
      return parsed.map((item) => ({
        id: item.id,
        sellerName: item.sellerName ?? sellerName,
        title: item.title,
        price: item.price,
        currency: item.currency,
        imageUrl: item.imageUrl ?? item.imageUri,
        createdAt: item.createdAt
      }));
    } catch {
      return [];
    }
  });
};

export const AppProvider = ({ children }: React.PropsWithChildren) => {
  const { profile, user } = useAuth();
  const [locale, setLocaleState] = useState<Locale>("en");
  const [currency, setCurrencyState] = useState<AppCurrency>("EUR");
  const [apiStatus, setApiStatus] = useState<ApiStatus>("idle");
  const [resolvedShows, setResolvedShows] = useState<LiveShow[]>(getLocalizedLiveShows("en"));
  const [resolvedOrders, setResolvedOrders] = useState<Order[]>([]);
  const [resolvedChatMessages, setResolvedChatMessages] = useState<ChatMessage[]>(getLocalizedChatMessages("en"));
  const [managedShowId, setManagedShowId] = useState<string | undefined>(undefined);
  const [activeLiveShowId, setActiveLiveShowId] = useState<string | undefined>(undefined);
  const [streamingProfile, setStreamingProfile] = useState<StreamingProfile>({
    serverUrl: "",
    hostToken: "",
    viewerToken: "",
    showId: undefined,
    hostBroadcasting: false
  });
  const [bidReadiness, setBidReadiness] = useState<BuyerBidReadinessProfile>({
    ready: false,
    status: "not_ready"
  });
  const [sellerReadiness, setSellerReadiness] = useState<SellerReadinessProfile>({
    ready: false,
    status: "not_ready"
  });
  const [maxBids, setMaxBids] = useState<MaxBidMap>({});
  const [showReminders, setShowReminders] = useState<ShowReminderMap>({});
  const [favoriteLotKeywords, setFavoriteLotKeywords] = useState<FavoriteKeywordMap>([]);
  const [favoriteSellers, setFavoriteSellers] = useState<FavoriteSellerMap>([]);
  const [favoriteProducts, setFavoriteProducts] = useState<FavoriteProductMap>([]);
  const [buyNowListings, setBuyNowListings] = useState<BuyNowListing[]>([]);
  const [sellerChatThreads, setSellerChatThreads] = useState<SellerChatThreadMap>({});
  const [showLikeCounts, setShowLikeCounts] = useState<ShowLikeCountMap>({});
  const [likedShows, setLikedShows] = useState<LikedShowMap>({});
  const [keywordNotificationMatches, setKeywordNotificationMatches] = useState<KeywordNotificationMatchMap>({});
  const translate = (key: string) => translations[locale][key] ?? key;
  const sellerDisplayName =
    (!isPlaceholderUserProfile(profile) ? profile?.username?.trim() : "") ||
    user?.displayName?.trim() ||
    mockSellerSummary.storeName;
  const sellerSummary = useMemo(() => {
    const sellerOrders = resolvedOrders.filter((order) => order.kind === "sold");
    const sellerGmv = sellerOrders.reduce((sum, order) => {
      const match = order.totalLabel.match(/[\d.,]+/);
      if (!match) {
        return sum;
      }
      const value = Number.parseFloat(match[0].replace(",", "."));
      return Number.isFinite(value) ? sum + value : sum;
    }, 0);

    return {
      ...mockSellerSummary,
      storeName: sellerDisplayName,
      status: (sellerReadiness.ready ? "approved" : "pending_review") as SellerSummary["status"],
      upcomingShows: resolvedShows.filter((show) => show.sellerName === sellerDisplayName && show.status === "scheduled")
        .length,
      liveShows: resolvedShows.filter((show) => show.sellerName === sellerDisplayName && show.status === "live").length,
      orders: sellerOrders.length,
      gmvLabel: `${sellerGmv.toFixed(2)} EUR`
    };
  }, [resolvedOrders, resolvedShows, sellerDisplayName, sellerReadiness.ready]);
  const bidReadinessUserId = user?.uid ?? user?.email ?? "anonymous";
  const buyerDisplayName =
    profile?.fullName?.trim() || profile?.username?.trim() || user?.displayName?.trim() || translate("you");
  const currentProfileName = profile?.username?.trim() || user?.displayName?.trim() || buyerDisplayName;
  const hasBootstrappedDirectMessageNotifications = useRef(false);
  const sellerChatThreadsRef = useRef<SellerChatThreadMap>({});
  const lastRegisteredPushIdentity = useRef<string>("");

  const maxBidKeyForItem = (showId: string, itemId: string) => `${showId}:${itemId}`;

  const normalizeSellerName = (sellerName: string) =>
    sellerName === mockSellerSummary.storeName ? sellerDisplayName : sellerName;

  const normalizeShowSeller = (show: LiveShow): LiveShow => ({
    ...show,
    sellerName: normalizeSellerName(show.sellerName)
  });

  const normalizeOrderSeller = (order: Order): Order => ({
    ...order,
    sellerName: normalizeSellerName(order.sellerName)
  });

  const promoteActiveLiveShow = (shows: LiveShow[]) => {
    if (!activeLiveShowId) {
      return shows;
    }

    return shows.map((show) =>
      show.id === activeLiveShowId &&
      (show.status === "live" || show.auctionStatus === "live") &&
      show.status !== "ended" &&
      show.status !== "cancelled"
        ? {
            ...show,
            status: "live" as const
          }
        : show
    );
  };

  useEffect(() => {
    AsyncStorage.getItem(LOCALE_KEY).then((stored) => {
      if (stored === "en" || stored === "sk" || stored === "cs") {
        setLocaleState(stored);
      }
    });
    AsyncStorage.getItem(CURRENCY_KEY).then((stored) => {
      if (stored === "EUR" || stored === "CZK") {
        setCurrencyState(stored);
      }
    });
    AsyncStorage.getItem(bidReadinessKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setBidReadiness(JSON.parse(stored) as BuyerBidReadinessProfile);
      }
    });
    AsyncStorage.getItem(sellerReadinessKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setSellerReadiness(JSON.parse(stored) as SellerReadinessProfile);
      }
    });
    AsyncStorage.getItem(STREAMING_PROFILE_KEY).then((stored) => {
      if (stored) {
        setStreamingProfile(JSON.parse(stored) as StreamingProfile);
      }
    });
    AsyncStorage.getItem(maxBidsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setMaxBids(JSON.parse(stored) as MaxBidMap);
      } else {
        setMaxBids({});
      }
    });
    AsyncStorage.getItem(showRemindersKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setShowReminders(JSON.parse(stored) as ShowReminderMap);
      } else {
        setShowReminders({});
      }
    });
    AsyncStorage.getItem(favoriteKeywordsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setFavoriteLotKeywords(JSON.parse(stored) as FavoriteKeywordMap);
      } else {
        setFavoriteLotKeywords([]);
      }
    });
    AsyncStorage.getItem(favoriteSellersKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setFavoriteSellers(JSON.parse(stored) as FavoriteSellerMap);
      } else {
        setFavoriteSellers([]);
      }
    });
    AsyncStorage.getItem(favoriteProductsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setFavoriteProducts(JSON.parse(stored) as FavoriteProductMap);
      } else {
        setFavoriteProducts([]);
      }
    });
    AsyncStorage.getItem(SELLER_CHAT_THREADS_KEY).then((stored) => {
      if (stored) {
        setSellerChatThreads(JSON.parse(stored) as SellerChatThreadMap);
      } else {
        setSellerChatThreads({});
      }
    });
    AsyncStorage.getItem(showLikeCountsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setShowLikeCounts(JSON.parse(stored) as ShowLikeCountMap);
      } else {
        setShowLikeCounts({});
      }
    });
    AsyncStorage.getItem(likedShowsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setLikedShows(JSON.parse(stored) as LikedShowMap);
      } else {
        setLikedShows({});
      }
    });
    AsyncStorage.getItem(keywordMatchNotificationsKeyForUser(bidReadinessUserId)).then((stored) => {
      if (stored) {
        setKeywordNotificationMatches(JSON.parse(stored) as KeywordNotificationMatchMap);
      } else {
        setKeywordNotificationMatches({});
      }
    });
    loadAllBuyNowListingsFromStorage()
      .then((items) => {
        setBuyNowListings(items.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)));
      })
      .catch(() => {
        setBuyNowListings([]);
      });
    listMaxBidsFromApi(bidReadinessUserId)
      .then((items) => {
        const next = Object.fromEntries(
          items.map((entry) => [maxBidKeyForItem(entry.showId, entry.itemId), entry.maxAmount])
        );
        void AsyncStorage.setItem(maxBidsKeyForUser(bidReadinessUserId), JSON.stringify(next));
        setMaxBids(next);
      })
      .catch(() => undefined);
  }, [bidReadinessUserId]);

  useEffect(() => {
    if (profile?.preferredLocale && profile.preferredLocale !== locale) {
      setLocaleState(profile.preferredLocale);
      void AsyncStorage.setItem(LOCALE_KEY, profile.preferredLocale);
    }

    if (profile?.preferredCurrency && profile.preferredCurrency !== currency) {
      setCurrencyState(profile.preferredCurrency);
      void AsyncStorage.setItem(CURRENCY_KEY, profile.preferredCurrency);
    }
  }, [currency, locale, profile?.preferredCurrency, profile?.preferredLocale]);

  const persistMaxBids = async (next: MaxBidMap, userId = bidReadinessUserId) => {
    setMaxBids(next);
    await AsyncStorage.setItem(maxBidsKeyForUser(userId), JSON.stringify(next));
  };

  const persistShowReminders = async (next: ShowReminderMap, userId = bidReadinessUserId) => {
    setShowReminders(next);
    await AsyncStorage.setItem(showRemindersKeyForUser(userId), JSON.stringify(next));
  };

  const persistFavoriteKeywords = async (next: FavoriteKeywordMap, userId = bidReadinessUserId) => {
    setFavoriteLotKeywords(next);
    await AsyncStorage.setItem(favoriteKeywordsKeyForUser(userId), JSON.stringify(next));
  };

  const persistFavoriteSellers = async (next: FavoriteSellerMap, userId = bidReadinessUserId) => {
    setFavoriteSellers(next);
    await AsyncStorage.setItem(favoriteSellersKeyForUser(userId), JSON.stringify(next));
  };

  const persistFavoriteProducts = async (next: FavoriteProductMap, userId = bidReadinessUserId) => {
    setFavoriteProducts(next);
    await AsyncStorage.setItem(favoriteProductsKeyForUser(userId), JSON.stringify(next));
  };

  const persistSellerChatThreads = async (next: SellerChatThreadMap) => {
    sellerChatThreadsRef.current = next;
    setSellerChatThreads(next);
    await AsyncStorage.setItem(SELLER_CHAT_THREADS_KEY, JSON.stringify(next));
  };

  const getSeenDirectMessageIds = async () => {
    const stored = await AsyncStorage.getItem(`${DIRECT_CHAT_SEEN_MESSAGES_KEY}:${normalizeProfileName(currentProfileName)}`);
    return stored ? (JSON.parse(stored) as Record<string, true>) : {};
  };

  const persistSeenDirectMessageIds = async (next: Record<string, true>) => {
    await AsyncStorage.setItem(
      `${DIRECT_CHAT_SEEN_MESSAGES_KEY}:${normalizeProfileName(currentProfileName)}`,
      JSON.stringify(next)
    );
  };

  const persistShowLikeCounts = async (next: ShowLikeCountMap, userId = bidReadinessUserId) => {
    setShowLikeCounts(next);
    await AsyncStorage.setItem(showLikeCountsKeyForUser(userId), JSON.stringify(next));
  };

  const persistLikedShows = async (next: LikedShowMap, userId = bidReadinessUserId) => {
    setLikedShows(next);
    await AsyncStorage.setItem(likedShowsKeyForUser(userId), JSON.stringify(next));
  };

  const persistKeywordNotificationMatches = async (
    next: KeywordNotificationMatchMap,
    userId = bidReadinessUserId
  ) => {
    setKeywordNotificationMatches(next);
    await AsyncStorage.setItem(keywordMatchNotificationsKeyForUser(userId), JSON.stringify(next));
  };

  const persistSellerBuyNowListings = async (sellerName: string, next: BuyNowListing[]) => {
    await AsyncStorage.setItem(buyNowItemsKeyForSeller(sellerName), JSON.stringify(next));
    const refreshed = await loadAllBuyNowListingsFromStorage();
    setBuyNowListings(refreshed.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)));
  };

  const syncShowSocialState = (shows: LiveShow[], userId = bidReadinessUserId) => {
    setShowLikeCounts((current) => {
      const next = { ...current };
      let changed = false;

      shows.forEach((show) => {
        if (typeof show.likeCount === "number" && next[show.id] !== show.likeCount) {
          next[show.id] = show.likeCount;
          changed = true;
        }
      });

      if (changed) {
        void AsyncStorage.setItem(showLikeCountsKeyForUser(userId), JSON.stringify(next));
      }

      return changed ? next : current;
    });

    setLikedShows((current) => {
      const next = { ...current };
      let changed = false;

      shows.forEach((show) => {
        if (typeof show.likedByUser !== "boolean") {
          return;
        }

        if (show.likedByUser) {
          if (!next[show.id]) {
            next[show.id] = true;
            changed = true;
          }
        } else if (next[show.id]) {
          delete next[show.id];
          changed = true;
        }
      });

      if (changed) {
        void AsyncStorage.setItem(likedShowsKeyForUser(userId), JSON.stringify(next));
      }

      return changed ? next : current;
    });
  };

  const getMaxBid = (showId: string, itemId: string) => {
    const value = maxBids[maxBidKeyForItem(showId, itemId)];
    return typeof value === "number" ? value : undefined;
  };

  const getShowLikeCount = (showId: string) => showLikeCounts[showId] ?? 0;

  const isShowLiked = (showId: string) => Boolean(likedShows[showId]);

  const toggleShowLike = async (showId: string) => {
    const liked = Boolean(likedShows[showId]);
    const currentCount = showLikeCounts[showId] ?? 0;
    const previousLikedShows = likedShows;
    const previousCounts = showLikeCounts;
    const applyResolvedShowLike = (likeCount: number, likedByUser: boolean) => {
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                likeCount,
                likedByUser
              }
            : show
        )
      );
    };

    if (liked) {
      const nextLikedShows: LikedShowMap = { ...likedShows };
      delete nextLikedShows[showId];
      const nextCounts = {
        ...showLikeCounts,
        [showId]: Math.max(0, currentCount - 1)
      };
      await persistLikedShows(nextLikedShows);
      await persistShowLikeCounts(nextCounts);
      applyResolvedShowLike(Math.max(0, currentCount - 1), false);
      try {
        const result = await toggleShowLikeInApi(showId, bidReadinessUserId);
        const resolvedLikedShows: LikedShowMap = result.liked ? { ...nextLikedShows, [showId]: true } : nextLikedShows;
        await persistLikedShows(resolvedLikedShows);
        await persistShowLikeCounts({
          ...nextCounts,
          [showId]: result.likeCount
        });
        applyResolvedShowLike(result.likeCount, result.liked);
      } catch (error) {
        await persistLikedShows(previousLikedShows);
        await persistShowLikeCounts(previousCounts);
        applyResolvedShowLike(currentCount, true);
        throw error;
      }
      return;
    }

    const optimisticLikedShows: LikedShowMap = {
      ...likedShows,
      [showId]: true
    };
    const optimisticCounts = {
      ...showLikeCounts,
      [showId]: currentCount + 1
    };
    await persistLikedShows(optimisticLikedShows);
    await persistShowLikeCounts(optimisticCounts);
    applyResolvedShowLike(currentCount + 1, true);
    try {
      const result = await toggleShowLikeInApi(showId, bidReadinessUserId);
      const resolvedLikedShows: LikedShowMap = result.liked
        ? { ...optimisticLikedShows, [showId]: true }
        : previousLikedShows;
      await persistLikedShows(resolvedLikedShows);
      await persistShowLikeCounts({
        ...optimisticCounts,
        [showId]: result.likeCount
      });
      applyResolvedShowLike(result.likeCount, result.liked);
    } catch (error) {
      await persistLikedShows(previousLikedShows);
      await persistShowLikeCounts(previousCounts);
      applyResolvedShowLike(currentCount, false);
      throw error;
    }
  };

  const addFavoriteLotKeyword = async (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }

    if (favoriteLotKeywords.some((item) => item.value.toLowerCase() === trimmed.toLowerCase())) {
      return;
    }

    await persistFavoriteKeywords([
      {
        id: `keyword_${Date.now()}`,
        value: trimmed,
        createdAt: new Date().toISOString()
      },
      ...favoriteLotKeywords
    ]);
  };

  const removeFavoriteLotKeyword = async (id: string) => {
    await persistFavoriteKeywords(favoriteLotKeywords.filter((item) => item.id !== id));
  };

  const getBuyNowListingsForSeller = (sellerName: string) =>
    [
      ...buyNowListings.filter(
        (item) =>
          normalizeSellerName(item.sellerName).trim().toLowerCase() ===
          normalizeSellerName(sellerName).trim().toLowerCase()
      ),
      ...resolvedShows
        .filter(
          (show) =>
            normalizeSellerName(show.sellerName).trim().toLowerCase() ===
            normalizeSellerName(sellerName).trim().toLowerCase()
        )
        .flatMap((show) =>
          show.items
            .filter((item) => item.mode === "buy_now" && typeof item.buyNowPrice === "number")
            .map((item) => ({
              id: `show_buy_now_${show.id}_${item.id}`,
              sellerName: normalizeSellerName(show.sellerName),
              title: item.title,
              price: item.buyNowPrice ?? 0,
              currency: item.currency ?? "EUR",
              imageUrl: item.imageUrl,
              createdAt: show.scheduledForIso ?? new Date().toISOString()
            }))
        )
    ]
      .filter(
        (item, index, list) =>
          list.findIndex(
            (candidate) =>
              candidate.title.trim().toLowerCase() === item.title.trim().toLowerCase() &&
              candidate.sellerName.trim().toLowerCase() === item.sellerName.trim().toLowerCase() &&
              candidate.price === item.price
          ) === index
      )
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));

  const addBuyNowListing = async (input: {
    title: string;
    price: number;
    currency: AppCurrency;
    imageUrl?: string;
  }) => {
    const created = await createBuyNowListingFromApi({
      sellerName: sellerDisplayName,
      title: input.title.trim(),
      price: input.price,
      currency: input.currency,
      imageUrl: input.imageUrl
    });

    setBuyNowListings((current) =>
      [created, ...current.filter((item) => item.id !== created.id)].sort(
        (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)
      )
    );
  };

  const removeBuyNowListing = async (id: string) => {
    await deleteBuyNowListingFromApi(id);
    setBuyNowListings((current) => current.filter((item) => item.id !== id));
  };

  const isFavoriteSeller = (sellerName: string) =>
    favoriteSellers.some((item) => item.sellerName.toLowerCase() === sellerName.toLowerCase());

  const toggleFavoriteSeller = async (sellerName: string) => {
    const existing = favoriteSellers.find((item) => item.sellerName.toLowerCase() === sellerName.toLowerCase());
    if (existing) {
      await persistFavoriteSellers(favoriteSellers.filter((item) => item.id !== existing.id));
      return;
    }

    await persistFavoriteSellers([
      {
        id: `fav_seller_${Date.now()}`,
        sellerName,
        createdAt: new Date().toISOString()
      },
      ...favoriteSellers
    ]);
  };

  const isFavoriteProduct = (productId: string) =>
    favoriteProducts.some((item) => item.productId === productId);

  const toggleFavoriteProduct = async (product: BuyNowListing) => {
    const existing = favoriteProducts.find((item) => item.productId === product.id);
    if (existing) {
      await persistFavoriteProducts(favoriteProducts.filter((item) => item.id !== existing.id));
      return;
    }

    await persistFavoriteProducts([
      {
        id: `fav_product_${Date.now()}`,
        productId: product.id,
        sellerName: product.sellerName,
        title: product.title,
        priceLabel: `${product.price.toFixed(2)} ${product.currency}`,
        imageUrl: product.imageUrl,
        createdAt: new Date().toISOString()
      },
      ...favoriteProducts
    ]);
  };

  const buyNowProduct = async (productId: string) => {
    const derivedBuyNowProducts = resolvedShows.flatMap((show) =>
      show.items
        .filter((item) => item.mode === "buy_now" && typeof item.buyNowPrice === "number")
        .map((item) => ({
          id: `show_buy_now_${show.id}_${item.id}`,
          sellerName: normalizeSellerName(show.sellerName),
          title: item.title,
          price: item.buyNowPrice ?? 0,
          currency: item.currency ?? "EUR",
          imageUrl: item.imageUrl,
          createdAt: show.scheduledForIso ?? new Date().toISOString()
        }))
    );

    const product = [...buyNowListings, ...derivedBuyNowProducts].find((item) => item.id === productId);
    if (!product) {
      throw new Error("Product not found");
    }

    setResolvedOrders((current) => [
      {
        id: `buy_now_order_${Date.now()}`,
        kind: "won",
        showTitle: `${translate("buyNow")} · ${product.sellerName}`,
        sellerName: product.sellerName,
        totalLabel: `${product.price.toFixed(2)} ${product.currency}`,
        status: "paid",
        placedAt: new Date().toISOString(),
        itemTitles: [product.title]
      },
      ...current
    ]);

    if (buyNowListings.some((item) => item.id === productId)) {
      await removeBuyNowListing(productId);
    }
  };

  const getSellerConversation = (sellerName: string) =>
    sellerChatThreads[getDirectThreadKey(currentProfileName, sellerName)] ?? [];

  const getSellerChatThreadSummaries = () =>
    Object.entries(sellerChatThreads)
      .filter(([threadKey]) => getThreadParticipants(threadKey).includes(normalizeProfileName(currentProfileName)))
      .map(([threadKey, messages]) => ({
        sellerName: getCounterpartFromThread(threadKey, currentProfileName) ?? threadKey,
        lastMessage: messages[messages.length - 1],
        messageCount: messages.length
      }))
      .sort((left, right) => {
        const leftTime = left.lastMessage ? Date.parse(left.lastMessage.createdAt) : 0;
        const rightTime = right.lastMessage ? Date.parse(right.lastMessage.createdAt) : 0;
        return rightTime - leftTime;
      });

  const refreshSellerChatThreads = async () => {
    if (!currentProfileName.trim()) {
      return;
    }

    const threads = await listSellerChatThreadSummariesFromApi(currentProfileName);
    const next = { ...sellerChatThreadsRef.current };

    threads.forEach((thread) => {
      const threadKey = getDirectThreadKey(currentProfileName, thread.sellerName);
      const previous = next[threadKey] ?? [];
      if (thread.lastMessage) {
        const hasMessage = previous.some((message) => message.id === thread.lastMessage?.id);
        next[threadKey] = hasMessage
          ? previous
          : [...previous, thread.lastMessage].sort(
              (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)
            );
      } else if (!next[threadKey]) {
        next[threadKey] = [];
      }
    });

    await persistSellerChatThreads(next);
  };

  const refreshSellerConversation = async (sellerName: string) => {
    if (!currentProfileName.trim() || !sellerName.trim()) {
      return;
    }

    const conversation = await listSellerConversationFromApi(currentProfileName, sellerName);
    const threadKey = getDirectThreadKey(currentProfileName, sellerName);
    await persistSellerChatThreads({
      ...sellerChatThreadsRef.current,
      [threadKey]: conversation
    });
  };

  const sendSellerMessage = async (sellerName: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    const nowIso = new Date().toISOString();
    const threadKey = getDirectThreadKey(currentProfileName, sellerName);
    const nextMessage: SellerProfileMessage = {
      id: `seller_chat_${Date.now()}`,
      sellerName,
      author: currentProfileName,
      text: trimmed,
      createdAt: nowIso,
      kind: normalizeProfileName(currentProfileName) === normalizeProfileName(sellerDisplayName) ? "seller" : "buyer"
    };
    const currentThreads = sellerChatThreadsRef.current;
    const nextThread = [...(currentThreads[threadKey] ?? []), nextMessage];
    await persistSellerChatThreads({
      ...currentThreads,
      [threadKey]: nextThread
    });

    try {
      const delivered = await sendSellerMessageToApi({
        from: currentProfileName,
        to: sellerName,
        text: trimmed
      });

      const refreshedThreads = sellerChatThreadsRef.current;
      const existingThread = refreshedThreads[threadKey] ?? [];
      const withoutOptimistic = existingThread.filter((message) => message.id !== nextMessage.id);
      await persistSellerChatThreads({
        ...refreshedThreads,
        [threadKey]: [...withoutOptimistic, delivered].sort(
          (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)
        )
      });
    } catch {
      // Keep optimistic message locally visible and let next refresh reconcile.
    }
  };

  useEffect(() => {
    let active = true;

    const registerPushToken = async () => {
      const trimmedProfileName = currentProfileName.trim();
      if (!trimmedProfileName) {
        return;
      }

      try {
        const token = await getExpoPushToken();
        if (!active || !token) {
          return;
        }

        const registrationKey = `${normalizeProfileName(trimmedProfileName)}::${token}`;
        if (lastRegisteredPushIdentity.current === registrationKey) {
          return;
        }

        await registerPushTokenWithApi({
          profileName: trimmedProfileName,
          pushToken: token
        });

        if (active) {
          lastRegisteredPushIdentity.current = registrationKey;
        }
      } catch {
        // Keep the app usable even if push token registration fails.
      }
    };

    void registerPushToken();

    return () => {
      active = false;
    };
  }, [currentProfileName]);

  useEffect(() => {
    let active = true;

    const syncDirectMessages = async () => {
      if (!currentProfileName.trim()) {
        return;
      }

      try {
        const threads = await listSellerChatThreadSummariesFromApi(currentProfileName);
        if (!active) {
          return;
        }

        const next = { ...sellerChatThreadsRef.current };
        const seen = await getSeenDirectMessageIds();
        const nextSeen = { ...seen };
        const shouldNotify = hasBootstrappedDirectMessageNotifications.current;
        const permissionGranted = shouldNotify ? await ensureNotificationPermission() : false;

        for (const thread of threads) {
          const threadKey = getDirectThreadKey(currentProfileName, thread.sellerName);
          if (thread.lastMessage) {
            const existingMessages = next[threadKey] ?? [];
            const hasMessage = existingMessages.some((message) => message.id === thread.lastMessage?.id);
            if (!hasMessage) {
              next[threadKey] = [...existingMessages, thread.lastMessage].sort(
                (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)
              );
            }

            const incoming =
              normalizeProfileName(thread.lastMessage.author) !== normalizeProfileName(currentProfileName);

            if (incoming && !nextSeen[thread.lastMessage.id]) {
              if (shouldNotify && permissionGranted) {
                await sendDirectMessageNotification({
                  senderName: thread.sellerName,
                  text: thread.lastMessage.text,
                  counterpartName: thread.sellerName
                });
              }
              nextSeen[thread.lastMessage.id] = true;
            }
          } else if (!next[threadKey]) {
            next[threadKey] = [];
          }
        }

        await persistSellerChatThreads(next);
        await persistSeenDirectMessageIds(nextSeen);
        hasBootstrappedDirectMessageNotifications.current = true;
      } catch {
        // Keep chat available from local cache if remote sync fails.
      }
    };

    void syncDirectMessages();
    const interval = setInterval(() => {
      void syncDirectMessages();
    }, 7000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [currentProfileName]);

  const saveMaxBid = async (showId: string, itemId: string, amount: number) => {
    const previous = maxBids;
    const next = {
      ...maxBids,
      [maxBidKeyForItem(showId, itemId)]: amount
    };
    await persistMaxBids(next);

    try {
      await saveMaxBidToApi(showId, itemId, {
        userId: bidReadinessUserId,
        buyerName: buyerDisplayName,
        maxAmount: amount
      });
    } catch (error) {
      await persistMaxBids(previous);
      throw error;
    }
  };

  const clearMaxBid = async (showId: string, itemId: string) => {
    const previous = maxBids;
    const next = { ...maxBids };
    delete next[maxBidKeyForItem(showId, itemId)];
    await persistMaxBids(next);

    try {
      await deleteMaxBidFromApi(showId, itemId, bidReadinessUserId);
    } catch (error) {
      await persistMaxBids(previous);
      throw error;
    }
  };

  const isShowReminderEnabled = (showId: string) => Boolean(showReminders[showId]);

  const toggleShowReminder = async (show: LiveShow) => {
    const existing = showReminders[show.id];
    if (existing) {
      await cancelScheduledNotification(existing.notificationId).catch(() => undefined);
      const next = { ...showReminders };
      delete next[show.id];
      await persistShowReminders(next);
      return false;
    }

    if (!show.scheduledForIso) {
      throw new Error("Missing scheduled start time");
    }

    const granted = await ensureNotificationPermission();
    if (!granted) {
      throw new Error("Notification permission denied");
    }

    const scheduled = await scheduleShowReminderNotification(show);
    const nextReminder: ScheduledShowReminder = {
      showId: show.id,
      title: show.title,
      scheduledForIso: show.scheduledForIso,
      notificationId: scheduled.notificationId
    };
    await persistShowReminders({
      ...showReminders,
      [show.id]: nextReminder
    });
    return true;
  };

  const reconcileShowReminders = async (shows: LiveShow[]) => {
    if (Object.keys(showReminders).length === 0) {
      return;
    }

    let nextMap = showReminders;
    let changed = false;

    for (const reminder of Object.values(showReminders)) {
      const show = shows.find((entry) => entry.id === reminder.showId);
      if (!show) {
        continue;
      }

      const isLive = show.status === "live" || show.auctionStatus === "live";
      if (isLive) {
        if (!reminder.notifiedLiveAt) {
          await sendShowLiveNowNotification(show).catch(() => undefined);
        }
        await cancelScheduledNotification(reminder.notificationId).catch(() => undefined);
        const copy = { ...nextMap };
        delete copy[reminder.showId];
        nextMap = copy;
        changed = true;
        continue;
      }

      if (show.scheduledForIso && show.scheduledForIso !== reminder.scheduledForIso) {
        await cancelScheduledNotification(reminder.notificationId).catch(() => undefined);
        const scheduled = await scheduleShowReminderNotification(show).catch(() => null);
        if (scheduled) {
          nextMap = {
            ...nextMap,
            [show.id]: {
              ...reminder,
              title: show.title,
              scheduledForIso: show.scheduledForIso,
              notificationId: scheduled.notificationId
            }
          };
          changed = true;
        }
      }
    }

    if (changed) {
      await persistShowReminders(nextMap);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const scanFavoriteKeywordMatches = async () => {
      if (favoriteLotKeywords.length === 0) {
        return;
      }

      const scheduledMatches = resolvedShows.flatMap((show) => {
        if (show.status !== "scheduled") {
          return [];
        }

        return show.items.flatMap((item) => {
          const haystack = `${item.title} ${item.category ?? ""}`.toLowerCase();

          return favoriteLotKeywords
            .filter((keyword) => haystack.includes(keyword.value.trim().toLowerCase()))
            .map((keyword) => ({
              key: `${show.id}:${item.id}:${keyword.id}`,
              keyword: keyword.value,
              itemTitle: item.title,
              showId: show.id,
              showTitle: show.title,
              sellerName: show.sellerName,
              kind: "scheduled_lot" as const
            }));
        });
      });

      const buyNowMatches = buyNowListings.flatMap((item) => {
        const haystack = `${item.title}`.toLowerCase();

        return favoriteLotKeywords
          .filter((keyword) => haystack.includes(keyword.value.trim().toLowerCase()))
          .map((keyword) => ({
            key: `buy_now:${item.id}:${keyword.id}`,
            keyword: keyword.value,
            itemTitle: item.title,
            sellerName: item.sellerName,
            kind: "buy_now_product" as const,
            productId: item.id
          }));
      });

      const pendingMatches = [...scheduledMatches, ...buyNowMatches].filter(
        (entry) => !keywordNotificationMatches[entry.key]
      );

      if (pendingMatches.length === 0) {
        return;
      }

      const granted = await ensureNotificationPermission().catch(() => false);
      if (!granted || cancelled) {
        return;
      }

      let nextMatches = { ...keywordNotificationMatches };

      for (const match of pendingMatches) {
        if (cancelled) {
          return;
        }

        await sendFavoriteKeywordNotification({
          keyword: match.keyword,
          itemTitle: match.itemTitle,
          sellerName: match.sellerName,
          kind: match.kind,
          showId: match.kind === "scheduled_lot" ? match.showId : undefined,
          showTitle: match.kind === "scheduled_lot" ? match.showTitle : undefined,
          productId: match.kind === "buy_now_product" ? match.productId : undefined
        }).catch(() => undefined);
        nextMatches[match.key] = true;
      }

      await persistKeywordNotificationMatches(nextMatches);
    };

    void scanFavoriteKeywordMatches();

    return () => {
      cancelled = true;
    };
  }, [buyNowListings, favoriteLotKeywords, keywordNotificationMatches, resolvedShows]);

  const refreshRemoteData = async () => {
    setApiStatus("loading");

    try {
      const nextShows = await getShowsFromApi(bidReadinessUserId);
      const remoteBuyNowListings = await listBuyNowListingsFromApi().catch(() => [] as BuyNowListing[]);
      const localizedShows = nextShows.map((show) => normalizeShowSeller(localizeShowForLocale(show, locale)));
      const mergedShows = promoteActiveLiveShow(localizedShows);
      setResolvedShows(mergedShows);
      setBuyNowListings(
        remoteBuyNowListings.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
      );
      syncShowSocialState(mergedShows);
      void reconcileShowReminders(mergedShows);
      const detectedLiveShow = mergedShows.find(
        (show) => show.sellerName === sellerDisplayName && (show.status === "live" || show.auctionStatus === "live")
      );
      setActiveLiveShowId(detectedLiveShow?.id ?? undefined);

      try {
        const nextOrders = await getOrdersFromApi({
          userId: bidReadinessUserId,
          sellerName: sellerDisplayName
        });
        setResolvedOrders(nextOrders.map((order) => normalizeOrderSeller(localizeOrderForLocale(order, locale))));
      } catch {
        setResolvedOrders([]);
      }

      setApiStatus("ready");
    } catch {
      setApiStatus("fallback");
    }
  };

  const refreshShow = async (showId: string) => {
    try {
      const nextShow = await getShowFromApi(showId, bidReadinessUserId);
      const localizedShow = promoteActiveLiveShow([normalizeShowSeller(localizeShowForLocale(nextShow, locale))])[0];

      setResolvedShows((current) => {
        if (!current.some((show) => show.id === showId)) {
          return [localizedShow, ...current];
        }

        return current.map((show) => (show.id === showId ? localizedShow : show));
      });
      syncShowSocialState([localizedShow]);
      void reconcileShowReminders([localizedShow]);
      if (
        localizedShow.sellerName === sellerDisplayName &&
        (localizedShow.status === "live" || localizedShow.auctionStatus === "live")
      ) {
        setActiveLiveShowId(showId);
      } else {
        setActiveLiveShowId((current) => (current === showId ? undefined : current));
      }
      setApiStatus("ready");
    } catch {
      setApiStatus((current) => (current === "ready" ? current : "fallback"));
    }
  };

  const placeBid = async (showId: string, amount: number) => {
    const result = await placeBidFromApiAsUser(showId, amount, {
      userId: bidReadinessUserId,
      buyerName: buyerDisplayName
    });

    if (result.accepted) {
      await refreshShow(showId);
    }

    return {
      accepted: result.accepted,
      currentPrice: result.auction.currentPrice
    };
  };

  const settleAuctionWinner = async (showId: string) => {
    try {
      const settlement = await settleAuctionFromApiAsUser(showId, {
        userId: bidReadinessUserId,
        buyerName: buyerDisplayName
      });
      const normalizedSettlementOrder = normalizeOrderSeller(settlement.order);
      setResolvedOrders((current) => [normalizedSettlementOrder, ...current.filter((order) => order.id !== settlement.order.id)]);
      await refreshShow(showId);
      return {
        ...settlement,
        order: normalizedSettlementOrder
      };
    } catch {
      const show = resolvedShows.find((item) => item.id === showId);
      const currentPrice = show?.currentBid ?? 0;
      const fallbackOrder: Order = {
        id: `ord_local_${Date.now()}`,
        kind: "won",
        buyerName: translate("you"),
        sellerName: show?.sellerName ?? sellerSummary.storeName,
        showTitle: show?.title ?? "BidWave",
        status: "paid",
        placedAt: new Date().toISOString(),
        totalLabel: `${currentPrice.toFixed(2)} EUR`,
        shipmentGroupLabel: `stream-${showId}`
      };

      setResolvedOrders((current) => [fallbackOrder, ...current]);
      return {
        order: fallbackOrder,
        shipmentGroupId: `stream-${showId}`,
        shippingStatus: "open" as const,
        chargedAmount: currentPrice,
        currency: "EUR"
      };
    }
  };

  const closeAuctionAndSettleWinner = async (showId: string) => {
    try {
      const closed = await closeAuctionForSettlement(showId);
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                auctionStatus: closed.status,
                auctionEndsAt: closed.endsAt
              }
            : show
        )
      );
    } catch {
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                auctionStatus: "ended"
              }
            : show
        )
      );
    }

    return settleAuctionWinner(showId);
  };

  const createShow = async (input: CreateShowInput) => {
    try {
      const created = normalizeShowSeller(await createShowFromApi(input));
      setResolvedShows((current) => [created, ...current]);
      setManagedShowId(created.id);
      setApiStatus("ready");
      return created;
    } catch (error) {
      setApiStatus("fallback");
      const message = error instanceof Error && error.message ? error.message : translate("streamSyncFailedBody");
      throw new Error(message);
    }
  };

  const addQueueItem = async (showId: string, input: QueueItemInput) => {
    try {
      const created = await addQueueItemFromApi(showId, input);
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                items: [...show.items, created].sort(
                  (left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0)
                )
              }
            : show
        )
      );
      await refreshShow(showId);
      setApiStatus("ready");
    } catch (error) {
      setApiStatus("fallback");
      const message = error instanceof Error && error.message ? error.message : translate("streamSyncFailedBody");
      throw new Error(message);
    }
  };

  const moveQueueItem = async (showId: string, itemId: string, direction: "up" | "down") => {
    try {
      const items = await moveQueueItemFromApi(showId, itemId, direction);
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                items
              }
            : show
        )
      );
      setApiStatus("ready");
    } catch {
      setResolvedShows((current) =>
        current.map((show) => {
          if (show.id !== showId) {
            return show;
          }

          const sorted = [...show.items].sort((left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0));
          const index = sorted.findIndex((item) => item.id === itemId);
          if (index === -1) {
            return show;
          }

          const targetIndex = direction === "up" ? index - 1 : index + 1;
          if (targetIndex < 0 || targetIndex >= sorted.length) {
            return show;
          }

          const currentItem = sorted[index];
          const targetItem = sorted[targetIndex];
          const currentPosition = currentItem.queuePosition ?? index + 1;
          currentItem.queuePosition = targetItem.queuePosition ?? targetIndex + 1;
          targetItem.queuePosition = currentPosition;

          return {
            ...show,
            items: sorted.sort((left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0))
          };
        })
      );
      setApiStatus("fallback");
    }
  };

  const updateShow = async (input: { showId: string; title: string; description: string; scheduledFor: string }) => {
    try {
      const updated = await updateShowFromApi(input);
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === input.showId
            ? {
                ...show,
                title: updated.title,
                description: updated.description,
                startsAt: updated.startsAt
              }
            : show
        )
      );
      setApiStatus("ready");
    } catch {
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === input.showId
            ? {
                ...show,
                title: input.title,
                description: input.description,
                startsAt: input.scheduledFor
              }
            : show
        )
      );
      setApiStatus("fallback");
    }
  };

  const cancelShow = async (showId: string) => {
    try {
      await cancelShowFromApi(showId);
      setResolvedShows((current) => current.filter((show) => show.id !== showId));
      if (managedShowId === showId) {
        const replacement = resolvedShows.find((show) => show.id !== showId)?.id;
        setManagedShowId(replacement);
      }
      setApiStatus("ready");
    } catch {
      setResolvedShows((current) => current.filter((show) => show.id !== showId));
      if (managedShowId === showId) {
        const replacement = resolvedShows.find((show) => show.id !== showId)?.id;
        setManagedShowId(replacement);
      }
      setApiStatus("fallback");
    }
  };

  const startStream = async (showId: string) => {
    setManagedShowId(showId);
    setActiveLiveShowId(showId);
    setResolvedShows((current) =>
      current.map((show) =>
        show.id === showId
          ? {
              ...show,
              status: "live",
              auctionStatus: show.auctionStatus === "ended" ? "scheduled" : show.auctionStatus
            }
          : show
      )
    );

    try {
      const started = await startStreamFromApi(showId);

      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                status: started.status,
                auctionStatus: show.auctionStatus === "ended" ? "scheduled" : show.auctionStatus
              }
            : show
        )
      );

      void refreshShow(showId);
      void refreshRemoteData();
      setApiStatus("ready");
    } catch (error) {
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                status: "scheduled",
                auctionStatus: show.auctionStatus === "live" ? "scheduled" : show.auctionStatus
              }
            : show
        )
      );
      if (activeLiveShowId === showId) {
        setActiveLiveShowId(undefined);
      }
      setApiStatus("fallback");
      const message = error instanceof Error && error.message ? error.message : translate("streamSyncFailedBody");
      throw new Error(message);
    }
  };

  const startNextAuction = async (showId: string) => {
    setActiveLiveShowId(showId);
    setResolvedShows((current) =>
      current.map((show) => {
        if (show.id !== showId) {
          return show;
        }

        const nextQueued = show.items.find((item) => item.lotStatus === "queued");
        if (!nextQueued) {
          return show;
        }

        return {
          ...show,
          status: "live",
          auctionStatus: "live",
          auctionEndsAt: new Date(Date.now() + 180_000).toISOString(),
          currentBid: nextQueued.startPrice ?? 5,
          minIncrement: 2.5,
          highestBidder: undefined,
          activeItemId: nextQueued.id,
          items: show.items.map((item) => ({
            ...item,
            lotStatus: item.id === nextQueued.id ? "live" : item.lotStatus === "live" ? "sold" : item.lotStatus
          }))
        };
      })
    );
    try {
      await startNextAuctionFromApi(showId);
      void refreshShow(showId);
      void refreshRemoteData();
    } catch {
      void refreshShow(showId);
    }
  };

  const endStream = async (showId: string) => {
    setResolvedShows((current) =>
      current.map((show) =>
        show.id === showId
          ? {
              ...show,
              status: "ended",
              auctionStatus: "ended"
            }
          : show
      )
    );
    if (streamingProfile.showId === showId) {
      void saveStreamingProfile({
        serverUrl: "",
        hostToken: "",
        viewerToken: "",
        showId: undefined,
        hostBroadcasting: false
      });
    }
    if (activeLiveShowId === showId) {
      setActiveLiveShowId(undefined);
    }
    if (managedShowId === showId) {
      const replacement = resolvedShows.find((show) => show.id !== showId && show.status === "scheduled")?.id;
      setManagedShowId(replacement);
    }

    try {
      await endStreamFromApi(showId);
      void refreshShow(showId);
      void refreshRemoteData();
      setApiStatus("ready");
    } catch {
      setApiStatus("fallback");
    }
  };

  const markShowLive = (showId: string) => {
    setResolvedShows((current) =>
      current.map((show) =>
        show.id === showId
          ? {
              ...show,
              status: "live",
              auctionStatus: show.auctionStatus === "ended" ? "scheduled" : show.auctionStatus
            }
          : show
      )
    );
    setManagedShowId(showId);
    setActiveLiveShowId(showId);
  };

  const searchCatalog = async (query: string) => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return [];
    }

    const localBuyNowResults = buyNowListings
      .filter((item) => `${item.title} ${item.sellerName}`.toLowerCase().includes(normalized))
      .map<CatalogSearchResult>((item) => ({
        id: `buy_now_${item.id}`,
        kind: "buy_now_product",
        itemId: item.id,
        itemTitle: item.title,
        itemCategory: translate("buyNow"),
        queuePosition: 0,
        sellerName: item.sellerName,
        priceLabel: `${item.price.toFixed(2)} ${item.currency}`,
        imageUrl: item.imageUrl
      }));

    try {
      const remoteResults = await searchCatalogFromApi(query);
      return [...remoteResults, ...localBuyNowResults];
    } catch {
      const scheduledResults = resolvedShows
        .flatMap((show) =>
          show.items
            .filter((item) => {
              const haystack = `${item.title} ${item.category ?? ""}`.toLowerCase();
              return haystack.includes(normalized);
            })
            .map((item) => ({
              id: `${show.id}_${item.id}`,
              kind: "scheduled_lot" as const,
              itemId: item.id,
              itemTitle: item.title,
              itemCategory: item.category ?? translate("categoryCollectibles"),
              queuePosition: item.queuePosition ?? 0,
              sellerName: show.sellerName,
              showId: show.id,
              showTitle: show.title,
              showStatus: show.status,
              startsAt: show.startsAt
            }))
        )
        .sort((left, right) => left.queuePosition - right.queuePosition);

      return [...scheduledResults, ...localBuyNowResults];
    }
  };

  const getChatMessages = (showId: string) =>
    resolvedChatMessages.filter((message) => message.showId === showId);

  const saveBidReadiness = async (input: BuyerBidReadinessInput, userId = bidReadinessUserId) => {
    const enrichBidReadiness = (base: BuyerBidReadinessProfile): BuyerBidReadinessProfile => ({
      ...base,
      fullName: input.fullName,
      dateOfBirth: input.dateOfBirth,
      line1: input.line1,
      city: input.city,
      postalCode: input.postalCode,
      countryCode: input.countryCode,
      phone: input.phone
    });
    const syncUserProfile = async () => {
      if (!user) {
        return;
      }

      await saveBidwaveUserProfile({
        username: profile?.username ?? user.displayName ?? "",
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        addressLine1: input.line1,
        city: input.city,
        postalCode: input.postalCode,
        country: input.countryCode,
        phone: input.phone,
        uid: user.uid,
        email: user.email,
        updatedAt: new Date().toISOString(),
        preferredLocale: profile?.preferredLocale,
        preferredCurrency: profile?.preferredCurrency,
        onboardingCompleted: profile?.onboardingCompleted
      });
    };

    try {
      const saved = await saveBidReadinessToApi(userId, input);
      const enriched = enrichBidReadiness(saved);
      setBidReadiness(enriched);
      await AsyncStorage.setItem(bidReadinessKeyForUser(userId), JSON.stringify(enriched));
      void syncUserProfile().catch(() => undefined);
      return enriched;
    } catch {
      const fallback = enrichBidReadiness({
        ready: true,
        status: "ready",
        defaultShippingAddressId: "addr_local_1",
        defaultShippingMethodId: input.defaultShippingMethodId,
        defaultPaymentMethodId: input.paymentMethodToken,
        termsAcceptedAt: new Date().toISOString(),
        shippingAddressSummary: `${input.line1}, ${input.city}`,
        shippingMethodLabel: findShippingLabel(input.defaultShippingMethodId),
        cardSummary: normalizeCardSummary(input.paymentMethodToken)
      });
      setBidReadiness(fallback);
      await AsyncStorage.setItem(bidReadinessKeyForUser(userId), JSON.stringify(fallback));
      void syncUserProfile().catch(() => undefined);
      return fallback;
    }
  };

  const saveSellerReadiness = async (input: SellerReadinessInput, userId = bidReadinessUserId) => {
    const nextProfile: SellerReadinessProfile = {
      ready: true,
      status: "ready",
      sellerType: input.sellerType,
      fullName: input.fullName,
      dateOfBirth: input.dateOfBirth,
      line1: input.line1,
      city: input.city,
      postalCode: input.postalCode,
      countryCode: input.countryCode,
      phone: input.phone,
      businessName: input.businessName?.trim() ?? "",
      companyId: input.companyId?.trim() ?? "",
      vatId: input.vatId?.trim() ?? "",
      feeAcceptedAt: input.acceptsSellerFee ? new Date().toISOString() : undefined,
      sellerTermsAcceptedAt: input.acceptsSellerTerms ? new Date().toISOString() : undefined
    };

    setSellerReadiness(nextProfile);
    await AsyncStorage.setItem(sellerReadinessKeyForUser(userId), JSON.stringify(nextProfile));
    if (user) {
      void saveBidwaveUserProfile({
        username: profile?.username ?? user.displayName ?? "",
        fullName: input.fullName,
        dateOfBirth: input.dateOfBirth,
        addressLine1: input.line1,
        city: input.city,
        postalCode: input.postalCode,
        country: input.countryCode,
        phone: input.phone,
        uid: user.uid,
        email: user.email,
        updatedAt: new Date().toISOString(),
        preferredLocale: profile?.preferredLocale,
        preferredCurrency: profile?.preferredCurrency,
        onboardingCompleted: profile?.onboardingCompleted
      }).catch(() => undefined);
    }
    return nextProfile;
  };

  const sendChatMessage = (showId: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    const createdAt = new Intl.DateTimeFormat(locale === "sk" ? "sk-SK" : locale === "cs" ? "cs-CZ" : "en-GB", {
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date());

    setResolvedChatMessages((current) => [
      ...current,
      {
        id: `chat_${Date.now()}`,
        showId,
        author: translate("you"),
        text: trimmed,
        createdAt,
        kind: "buyer"
      }
    ]);
  };

  const saveStreamingProfile = async (input: Partial<StreamingProfile>) => {
    setStreamingProfile((current) => {
      const next = {
        ...current,
        ...input
      };

      AsyncStorage.setItem(STREAMING_PROFILE_KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  };

  const clearStreamingProfile = async () => {
    const next: StreamingProfile = {
      serverUrl: "",
      hostToken: "",
      viewerToken: "",
      showId: undefined,
      hostBroadcasting: false
    };
    setStreamingProfile(next);
    await AsyncStorage.setItem(STREAMING_PROFILE_KEY, JSON.stringify(next));
  };

  const generateStreamingCredentials = async (showId: string) => {
    const credentials = await getStreamingCredentialsFromApi(showId);
    await saveStreamingProfile({
      serverUrl: credentials.serverUrl,
      hostToken: credentials.hostToken,
      viewerToken: credentials.viewerToken
    });
    return credentials;
  };

  useEffect(() => {
    sellerChatThreadsRef.current = sellerChatThreads;
  }, [sellerChatThreads]);

  useEffect(() => {
    refreshRemoteData();
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(bidReadinessKeyForUser(bidReadinessUserId))
      .then((stored) => {
        if (stored) {
          setBidReadiness(JSON.parse(stored) as BuyerBidReadinessProfile);
        } else {
          setBidReadiness({
            ready: false,
            status: "not_ready"
          });
        }
      })
      .catch(() => undefined);

    AsyncStorage.getItem(sellerReadinessKeyForUser(bidReadinessUserId))
      .then((stored) => {
        if (stored) {
          setSellerReadiness(JSON.parse(stored) as SellerReadinessProfile);
        } else {
          setSellerReadiness({
            ready: false,
            status: "not_ready"
          });
        }
      })
      .catch(() => undefined);

    getBidReadinessFromApi(bidReadinessUserId)
      .then((profile) => {
        return AsyncStorage.getItem(bidReadinessKeyForUser(bidReadinessUserId)).then((stored) => {
          const localProfile = stored ? (JSON.parse(stored) as BuyerBidReadinessProfile) : null;
          const mergedProfile: BuyerBidReadinessProfile = {
            ...localProfile,
            ...profile,
            fullName: profile.fullName ?? localProfile?.fullName,
            dateOfBirth: profile.dateOfBirth ?? localProfile?.dateOfBirth,
            line1: profile.line1 ?? localProfile?.line1,
            city: profile.city ?? localProfile?.city,
            postalCode: profile.postalCode ?? localProfile?.postalCode,
            countryCode: profile.countryCode ?? localProfile?.countryCode,
            phone: profile.phone ?? localProfile?.phone
          };
          setBidReadiness(mergedProfile);
          return AsyncStorage.setItem(bidReadinessKeyForUser(bidReadinessUserId), JSON.stringify(mergedProfile));
        });
      })
      .catch(() => undefined);
  }, [bidReadinessUserId]);

  useEffect(() => {
    setResolvedShows((current) => current.map((show) => normalizeShowSeller(localizeShowForLocale(show, locale))));
    setResolvedOrders((current) => current.map((order) => normalizeOrderSeller(localizeOrderForLocale(order, locale))));
    setResolvedChatMessages((current) =>
      current.map((message) => ({
        ...message,
        author:
          message.kind === "buyer" && (message.author === "You" || message.author === "Ty" || message.author === "Ty")
            ? translations[locale].you ?? message.author
            : message.author
      }))
    );
  }, [locale]);

  const setLocale = async (nextLocale: Locale) => {
    setLocaleState(nextLocale);
    await AsyncStorage.setItem(LOCALE_KEY, nextLocale);
  };

  const setCurrency = async (nextCurrency: AppCurrency) => {
    setCurrencyState(nextCurrency);
    await AsyncStorage.setItem(CURRENCY_KEY, nextCurrency);
  };

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      currency,
      setCurrency,
      t: (key: string) => translations[locale][key] ?? key,
      apiStatus,
      apiBaseUrl: getApiBaseUrl(),
      refreshRemoteData,
      refreshShow,
      bidReadiness,
      saveBidReadiness,
      sellerReadiness,
      saveSellerReadiness,
      favoriteLotKeywords,
      addFavoriteLotKeyword,
      removeFavoriteLotKeyword,
      favoriteSellers,
      favoriteProducts,
      buyNowListings,
      addBuyNowListing,
      removeBuyNowListing,
      getBuyNowListingsForSeller,
      toggleFavoriteSeller,
      isFavoriteSeller,
      toggleFavoriteProduct,
      isFavoriteProduct,
      buyNowProduct,
      getSellerConversation,
      getSellerChatThreadSummaries,
      refreshSellerConversation,
      refreshSellerChatThreads,
      sendSellerMessage,
      getShowLikeCount,
      isShowLiked,
      toggleShowLike,
      getMaxBid,
      saveMaxBid,
      clearMaxBid,
      isShowReminderEnabled,
      toggleShowReminder,
      placeBid,
      closeAuctionAndSettleWinner,
      settleAuctionWinner,
      createShow,
      updateShow,
      addQueueItem,
      moveQueueItem,
      cancelShow,
      startStream,
      startNextAuction,
      endStream,
      markShowLive,
      searchCatalog,
      managedShowId,
      activeLiveShowId,
      setManagedShow: setManagedShowId,
      streamingProfile,
      saveStreamingProfile,
      clearStreamingProfile,
      generateStreamingCredentials,
      getChatMessages,
      sendChatMessage,
      shows: resolvedShows,
      orders: resolvedOrders,
      sellerSummary,
      currentBuyerName: buyerDisplayName,
      currentProfileName,
      getShowById: (showId: string) => resolvedShows.find((show) => show.id === showId)
    }),
    [activeLiveShowId, apiStatus, bidReadiness, buyNowListings, buyerDisplayName, currency, currentProfileName, favoriteLotKeywords, favoriteProducts, favoriteSellers, likedShows, locale, managedShowId, maxBids, resolvedChatMessages, resolvedOrders, resolvedShows, sellerChatThreads, sellerReadiness, sellerSummary, showLikeCounts, showReminders, streamingProfile]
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
