import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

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
  sendFavoriteKeywordNotification,
  scheduleShowReminderNotification,
  sendShowLiveNowNotification
} from "../lib/notifications";
import { isPlaceholderUserProfile, saveBidwaveUserProfile } from "../services/userProfile";
import {
  addQueueItemFromApi,
  cancelShowFromApi,
  createShowFromApi,
  closeAuctionForSettlement,
  deleteMaxBidFromApi,
  endStreamFromApi,
  getBidReadinessFromApi,
  getApiBaseUrl,
  listMaxBidsFromApi,
  getOrdersFromApi,
  getShowFromApi,
  getShowsFromApi,
  getStreamingCredentialsFromApi,
  placeBidFromApiAsUser,
  moveQueueItemFromApi,
  searchCatalogFromApi,
  settleAuctionFromApiAsUser,
  saveMaxBidToApi,
  saveBidReadinessToApi,
  startStreamFromApi,
  startNextAuctionFromApi,
  updateShowFromApi
} from "../lib/api";
import {
  ApiStatus,
  AuctionSettlementResult,
  BuyerBidReadinessInput,
  BuyerBidReadinessProfile,
  CatalogSearchResult,
  ChatMessage,
  CreateShowInput,
  FavoriteLotKeyword,
  LiveShow,
  Locale,
  Order,
  PlaceBidResult,
  QueueItemInput,
  ScheduledShowReminder,
  SellerReadinessInput,
  SellerReadinessProfile,
  SellerSummary,
  StreamingCredentials,
  StreamingProfile
} from "../types";

type AppContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => Promise<void>;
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
  generateStreamingCredentials: (showId: string) => Promise<StreamingCredentials>;
  getChatMessages: (showId: string) => ChatMessage[];
  sendChatMessage: (showId: string, text: string) => void;
  shows: LiveShow[];
  orders: Order[];
  sellerSummary: SellerSummary;
  currentBuyerName: string;
  getShowById: (showId: string) => LiveShow | undefined;
};

const LOCALE_KEY = "bidwave-mobile-locale";
const BID_READINESS_KEY = "bidwave-mobile-bid-readiness";
const SELLER_READINESS_KEY = "bidwave-mobile-seller-readiness";
const STREAMING_PROFILE_KEY = "bidwave-mobile-streaming-profile";
const MAX_BIDS_KEY = "bidwave-mobile-max-bids";
const SHOW_REMINDERS_KEY = "bidwave-mobile-show-reminders";
const FAVORITE_KEYWORDS_KEY = "bidwave-mobile-favorite-keywords";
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

type MaxBidMap = Record<string, number>;
type ShowReminderMap = Record<string, ScheduledShowReminder>;
type FavoriteKeywordMap = FavoriteLotKeyword[];

export const AppProvider = ({ children }: React.PropsWithChildren) => {
  const { profile, user } = useAuth();
  const [locale, setLocaleState] = useState<Locale>("en");
  const [apiStatus, setApiStatus] = useState<ApiStatus>("idle");
  const [resolvedShows, setResolvedShows] = useState<LiveShow[]>(getLocalizedLiveShows("en"));
  const [resolvedOrders, setResolvedOrders] = useState<Order[]>([]);
  const [resolvedChatMessages, setResolvedChatMessages] = useState<ChatMessage[]>(getLocalizedChatMessages("en"));
  const [managedShowId, setManagedShowId] = useState<string | undefined>(undefined);
  const [activeLiveShowId, setActiveLiveShowId] = useState<string | undefined>(undefined);
  const [streamingProfile, setStreamingProfile] = useState<StreamingProfile>({
    serverUrl: "",
    hostToken: "",
    viewerToken: ""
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

  const getMaxBid = (showId: string, itemId: string) => {
    const value = maxBids[maxBidKeyForItem(showId, itemId)];
    return typeof value === "number" ? value : undefined;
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

  const refreshRemoteData = async () => {
    setApiStatus("loading");

    try {
      const nextShows = await getShowsFromApi();
      const localizedShows = nextShows.map((show) => normalizeShowSeller(localizeShowForLocale(show, locale)));
      const mergedShows = promoteActiveLiveShow(localizedShows);
      setResolvedShows(mergedShows);
      void reconcileShowReminders(mergedShows);
      const detectedLiveShow = mergedShows.find((show) => show.status === "live" || show.auctionStatus === "live");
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
      const nextShow = await getShowFromApi(showId);
      const localizedShow = promoteActiveLiveShow([normalizeShowSeller(localizeShowForLocale(nextShow, locale))])[0];

      setResolvedShows((current) => {
        if (!current.some((show) => show.id === showId)) {
          return [localizedShow, ...current];
        }

        return current.map((show) => (show.id === showId ? localizedShow : show));
      });
      void reconcileShowReminders([localizedShow]);
      if (localizedShow.status === "live" || localizedShow.auctionStatus === "live") {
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
    } catch {
      const localShow: LiveShow = {
        id: `show_local_${Date.now()}`,
        title: input.title,
        sellerName: input.sellerName ?? sellerSummary.storeName,
        status: "scheduled",
        scheduledForIso: input.scheduledFor,
        startsAt: new Intl.DateTimeFormat(
          locale === "sk" ? "sk-SK" : locale === "cs" ? "cs-CZ" : "en-GB",
          {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          }
        ).format(new Date(input.scheduledFor)),
        viewers: 0,
        coverTone: ["#0B6E4F", "#123524"],
        description: input.description,
        items: []
      };

      setResolvedShows((current) => [localShow, ...current]);
      setManagedShowId(localShow.id);
      setApiStatus("fallback");
      return localShow;
    }
  };

  const addQueueItem = async (showId: string, input: QueueItemInput) => {
    const notifyKeywordMatch = async (showTitle: string) => {
      const normalizedHaystack = `${input.title} ${input.category}`.toLowerCase();
      const matches = favoriteLotKeywords.filter((keyword) =>
        normalizedHaystack.includes(keyword.value.trim().toLowerCase())
      );

      if (!matches.length) {
        return;
      }

      const granted = await ensureNotificationPermission().catch(() => false);
      if (!granted) {
        return;
      }

      await Promise.all(
        matches.map((keyword) =>
          sendFavoriteKeywordNotification({
            keyword: keyword.value,
            lotTitle: input.title,
            showId,
            showTitle
          }).catch(() => undefined)
        )
      );
    };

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
      const showTitle = resolvedShows.find((entry) => entry.id === showId)?.title ?? "BidWave";
      void notifyKeywordMatch(showTitle);
      setApiStatus("ready");
    } catch {
      setResolvedShows((current) =>
        current.map((show) =>
          show.id === showId
            ? {
                ...show,
                items: [
                  ...show.items,
                  {
                    id: `item_local_${Date.now()}`,
                    title: input.title,
                    category: input.category,
                    mode: input.mode,
                    imageUrl: input.imageUrl,
                    priceLabel:
                      input.mode === "buy_now" && input.buyNowPrice
                        ? `${input.buyNowPrice.toFixed(2)} ${input.currency}`
                        : input.startPrice
                          ? `${input.startPrice.toFixed(2)} ${input.currency}`
                          : translate("liveBidLabel"),
                    currency: input.currency,
                    startPrice: input.startPrice,
                    buyNowPrice: input.buyNowPrice,
                    queuePosition: show.items.length + 1,
                    lotStatus: "queued"
                  }
                ]
              }
            : show
        )
      );
      const showTitle = resolvedShows.find((entry) => entry.id === showId)?.title ?? "BidWave";
      void notifyKeywordMatch(showTitle);
      setApiStatus("fallback");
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
    setResolvedShows((current) =>
      current.map((show) =>
        show.id === showId
          ? {
              ...show,
              status: "live",
              auctionStatus: "scheduled",
              auctionEndsAt: undefined,
              currentBid: undefined,
              minIncrement: undefined,
              highestBidder: undefined,
              activeItemId: undefined,
              items: show.items.map((item) => ({
                ...item,
                lotStatus: item.lotStatus === "live" ? "queued" : item.lotStatus
              }))
            }
          : show.status === "live" || show.auctionStatus === "live"
            ? {
                ...show,
                status: "ended",
                auctionStatus: show.auctionStatus === "live" ? "ended" : show.auctionStatus
              }
            : show
      )
    );
    setManagedShowId(showId);
    setActiveLiveShowId(showId);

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
            : show.status === "live" || show.auctionStatus === "live"
              ? {
                  ...show,
                  status: "ended",
                  auctionStatus: show.auctionStatus === "live" ? "ended" : show.auctionStatus
                }
              : show
        )
      );

      await refreshShow(showId);
      await refreshRemoteData();
      setApiStatus("ready");
    } catch {
      setApiStatus("fallback");
      throw new Error(translate("streamSyncFailedBody"));
    }
  };

  const startNextAuction = async (showId: string) => {
    setActiveLiveShowId(showId);
    try {
      await startNextAuctionFromApi(showId);
      await refreshShow(showId);
    } catch {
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
    }
  };

  const endStream = async (showId: string) => {
    try {
      await endStreamFromApi(showId);
      await refreshShow(showId);
      if (activeLiveShowId === showId) {
        setActiveLiveShowId(undefined);
      }
      setApiStatus("ready");
    } catch {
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
      if (activeLiveShowId === showId) {
        setActiveLiveShowId(undefined);
      }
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
          : show.status === "live" || show.auctionStatus === "live"
            ? {
                ...show,
                status: "ended",
                auctionStatus: show.auctionStatus === "live" ? "ended" : show.auctionStatus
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

    try {
      return await searchCatalogFromApi(query);
    } catch {
      return resolvedShows
        .flatMap((show) =>
          show.items
            .filter((item) => {
              const haystack = `${item.title} ${item.category ?? ""}`.toLowerCase();
              return haystack.includes(normalized);
            })
            .map((item) => ({
              id: `${show.id}_${item.id}`,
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

    try {
      const saved = await saveBidReadinessToApi(userId, input);
      const enriched = enrichBidReadiness(saved);
      setBidReadiness(enriched);
      await AsyncStorage.setItem(bidReadinessKeyForUser(userId), JSON.stringify(enriched));
      if (user) {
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
          updatedAt: new Date().toISOString()
        });
      }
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
      if (user) {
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
          updatedAt: new Date().toISOString()
        });
      }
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
        updatedAt: new Date().toISOString()
      });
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

  const value = useMemo(
    () => ({
      locale,
      setLocale,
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
      generateStreamingCredentials,
      getChatMessages,
      sendChatMessage,
      shows: resolvedShows,
      orders: resolvedOrders,
      sellerSummary,
      currentBuyerName: buyerDisplayName,
      getShowById: (showId: string) => resolvedShows.find((show) => show.id === showId)
    }),
    [activeLiveShowId, apiStatus, bidReadiness, buyerDisplayName, favoriteLotKeywords, locale, managedShowId, maxBids, resolvedChatMessages, resolvedOrders, resolvedShows, sellerReadiness, sellerSummary, showReminders, streamingProfile]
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
