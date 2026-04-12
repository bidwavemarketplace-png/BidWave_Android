import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Alert,
  FlatList,
  Keyboard,
  Modal,
  Pressable as NativePressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  ViewToken
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LiveKitStage } from "../components/LiveKitStage";
import { NumericKeyboardAccessory, NUMERIC_KEYBOARD_ACCESSORY_ID } from "../components/NumericKeyboardAccessory";
import { ScalePressable } from "../components/ScalePressable";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { localizeShowForLocale } from "../data/mockData";
import { useTheme } from "../hooks/useTheme";
import {
  clearViewerPresenceInApi,
  getShowsFromApi,
  getStreamingCredentialsFromApi,
  sendViewerHeartbeatToApi
} from "../lib/api";
import { CatalogSearchResult, LiveShow, RootStackParamList } from "../types";

const discoverStreamingCache = new Map<string, { serverUrl: string; viewerToken: string }>();
const discoverStreamingPromiseCache = new Map<string, Promise<{ serverUrl: string; viewerToken: string }>>();
const Pressable = ScalePressable;
const bidAlertsDisabledKeyForShow = (showId: string) => `bidwave-disable-bid-alerts-${showId}`;

type DiscoverSection = "live" | "scheduled";

export const DiscoverScreen = () => {
  const { colors } = useTheme();
  const { user } = useAuth();
  const {
    apiStatus,
    bidReadiness,
    clearMaxBid,
    currentBuyerName,
    getShowLikeCount,
    getMaxBid,
    isShowReminderEnabled,
    isShowLiked,
    locale,
    placeBid,
    saveMaxBid,
    streamingProfile,
    toggleShowReminder,
    toggleShowLike,
    t,
    shows,
    searchCatalog,
    activeLiveShowId
  } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarHeight = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CatalogSearchResult[]>([]);
  const [activeSection, setActiveSection] = useState<DiscoverSection>("live");
  const liveOverlayMode = !query.trim() && activeSection === "live";
  const liveChromeTop = Math.max(insets.top + 8, 16);
  const liveChromeHeight = 108;
  const liveChromeBottomGap = 10;
  const topOverlayInset = liveChromeTop + liveChromeHeight + liveChromeBottomGap;
  const bottomOverlayInset = tabBarHeight + 18;
  const headerOffset = query.trim() ? 126 : topOverlayInset + 12;
  const pageHeight = liveOverlayMode ? windowHeight : Math.max(320, windowHeight - tabBarHeight - headerOffset);
  const liveCardHeight = liveOverlayMode
    ? windowHeight
    : Math.max(320, Math.min(pageHeight, Math.round(windowHeight * 0.56)));
  const [visibleLiveShowId, setVisibleLiveShowId] = useState<string | undefined>(undefined);
  const [discoverShows, setDiscoverShows] = useState<LiveShow[]>(shows);
  const [bidAlertsDisabledByShow, setBidAlertsDisabledByShow] = useState<Record<string, boolean>>({});
  const activeSectionRef = useRef<DiscoverSection>("live");
  useEffect(() => {
    setDiscoverShows((current) => {
      if (current.length > 0) {
        return current.map((show) => localizeShowForLocale(show, locale));
      }

      return shows.map((show) => localizeShowForLocale(show, locale));
    });
  }, [locale]);

  const refreshDiscoverShows = React.useCallback(async () => {
    if (query.trim()) {
      return;
    }

    try {
      const nextShows = await getShowsFromApi(user?.uid ?? user?.email ?? undefined);
      setDiscoverShows(nextShows.map((show) => localizeShowForLocale(show, locale)));
    } catch {
      setDiscoverShows(shows.map((show) => localizeShowForLocale(show, locale)));
    }
  }, [locale, query, shows, user?.email, user?.uid]);

  const liveShows = useMemo(
    () =>
      [...discoverShows]
        .filter((show) => show.status === "live" || show.auctionStatus === "live")
        .sort((left, right) => right.viewers - left.viewers),
    [discoverShows]
  );

  const scheduledShows = useMemo(
    () =>
      [...discoverShows]
        .filter(
          (show) =>
            show.id !== activeLiveShowId &&
            show.status === "scheduled" &&
            show.auctionStatus !== "live" &&
            show.auctionStatus !== "scheduled"
        )
        .sort((left, right) => {
          const leftTime = new Date(left.scheduledForIso ?? left.startsAt).getTime();
          const rightTime = new Date(right.scheduledForIso ?? right.startsAt).getTime();

          if (!Number.isFinite(leftTime) || !Number.isFinite(rightTime)) {
            return left.title.localeCompare(right.title);
          }

          return leftTime - rightTime;
        }),
    [activeLiveShowId, discoverShows]
  );

  const feedData = activeSection === "live" ? liveShows : scheduledShows;
  const scheduledSearchResults = useMemo(
    () => results.filter((item) => item.kind === "scheduled_lot"),
    [results]
  );
  const buyNowSearchResults = useMemo(
    () => results.filter((item) => item.kind === "buy_now_product"),
    [results]
  );

  useEffect(() => {
    let active = true;

    if (!query.trim()) {
      setResults([]);
      return;
    }

    searchCatalog(query).then((items) => {
      if (active) {
        setResults(items);
      }
    });

    return () => {
      active = false;
    };
  }, [query, searchCatalog]);

  useEffect(() => {
    if (!query.trim()) {
      refreshDiscoverShows();
    }
  }, [query, refreshDiscoverShows]);

  useFocusEffect(
    React.useCallback(() => {
      if (!query.trim()) {
        refreshDiscoverShows();
      }

      const interval = setInterval(() => {
        if (!query.trim()) {
          refreshDiscoverShows();
        }
      }, 5000);

      return () => clearInterval(interval);
    }, [query, refreshDiscoverShows])
  );

  useEffect(() => {
    if (!query.trim()) {
      refreshDiscoverShows();
    }
  }, [activeSection, refreshDiscoverShows]);

  useEffect(() => {
    let cancelled = false;

    const loadBidPopupPrefs = async () => {
      const entries = await Promise.all(
        discoverShows.map(async (show) => {
          const stored = await AsyncStorage.getItem(bidAlertsDisabledKeyForShow(show.id));
          return [show.id, stored === "true"] as const;
        })
      );

      if (!cancelled) {
        setBidAlertsDisabledByShow(Object.fromEntries(entries));
      }
    };

    loadBidPopupPrefs().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [discoverShows]);

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  useEffect(() => {
    if (activeSection === "live") {
      setVisibleLiveShowId(liveShows[0]?.id);
    }
  }, [activeSection, liveShows]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<ViewToken> }) => {
      if (activeSectionRef.current !== "live") {
        return;
      }

      const firstVisible = viewableItems.find((item) => item.isViewable)?.item as LiveShow | undefined;
      if (firstVisible) {
        setVisibleLiveShowId(firstVisible.id);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 70
  }).current;

  return (
    <Screen style={styles.screen}>
      <View style={[!query.trim() ? styles.liveChrome : styles.inlineChrome, !query.trim() ? { top: liveChromeTop } : null]}>
        <View style={styles.searchShellCompact}>
          <View style={styles.searchRow}>
            {query.trim() ? (
              <ScalePressable
                style={[styles.backButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
                onPress={() => {
                  Keyboard.dismiss();
                  setQuery("");
                  setResults([]);
                }}
              >
                <Feather name="arrow-left" size={18} color={colors.text} />
              </ScalePressable>
            ) : null}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("searchLotsPlaceholder")}
              placeholderTextColor="#90A4C9"
              style={[styles.searchInputCompact, styles.searchInputFlex, { color: colors.text }]}
            />
          </View>
        </View>
        {!query.trim() ? (
          <View style={styles.segmentShellCompact}>
            <View style={styles.segmentRowCompact}>
              <View style={styles.segmentSlotCompact}>
                <Pressable
                  style={[styles.segmentButtonCompact, activeSection === "live" ? styles.segmentButtonActive : null]}
                  onPress={() => setActiveSection("live")}
                >
                  <Text style={[styles.segmentTextCompact, activeSection === "live" ? styles.segmentTextActive : null]}>
                    {t("liveNow")}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.segmentSlotCompact}>
                <Pressable
                  style={[
                    styles.segmentButtonCompact,
                    activeSection === "scheduled" ? styles.segmentButtonActive : null
                  ]}
                  onPress={() => setActiveSection("scheduled")}
                >
                  <Text style={[styles.segmentTextCompact, activeSection === "scheduled" ? styles.segmentTextActive : null]}>
                    {t("scheduled")}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {query.trim() ? (
        <ScrollView contentContainerStyle={styles.resultsContent} showsVerticalScrollIndicator={false}>
          <View style={styles.resultsHeader}>
            <Text style={styles.resultsEyebrow}>{t("searchAcrossStreams")}</Text>
            <Text style={styles.resultsTitle}>{t("searchResultsTitle")}</Text>
          </View>

          <View style={styles.searchSection}>
            <Text style={[styles.searchSectionTitle, { color: colors.text }]}>{t("scheduledStreamsResults")}</Text>
            {scheduledSearchResults.length ? (
              scheduledSearchResults.map((item) => (
                <Pressable
                  key={item.id}
                  style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => item.showId && navigation.navigate("LiveShow", { showId: item.showId })}
                >
                  <Text style={[styles.resultTitle, { color: colors.text }]}>{item.itemTitle}</Text>
                  <Text style={[styles.resultMeta, { color: colors.mutedText }]}>
                    {item.showTitle} · {item.sellerName}
                  </Text>
                  <Text style={[styles.resultMeta, { color: colors.mutedText }]}>
                    {t("queueOrderLabel")} #{item.queuePosition} · {item.startsAt}
                  </Text>
                  <Text style={[styles.resultTag, { color: colors.primary }]}>{item.itemCategory}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={[styles.searchSectionEmpty, { color: colors.mutedText }]}>{t("scheduledResultsEmpty")}</Text>
            )}
          </View>

          <View style={styles.searchSection}>
            <Text style={[styles.searchSectionTitle, { color: colors.text }]}>{t("buyNowProductsResults")}</Text>
            {buyNowSearchResults.length ? (
              buyNowSearchResults.map((item) => (
                <Pressable
                  key={item.id}
                  style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  onPress={() => navigation.navigate("SellerStore", { sellerName: item.sellerName, productId: item.itemId })}
                >
                  <Text style={[styles.resultTitle, { color: colors.text }]}>{item.itemTitle}</Text>
                  <Text style={[styles.resultMeta, { color: colors.mutedText }]}>
                    {item.sellerName} · {t("buyNow")}
                  </Text>
                  <Text style={[styles.resultMeta, { color: colors.mutedText }]}>{item.priceLabel}</Text>
                  <Text style={[styles.resultTag, { color: colors.primary }]}>{t("buyNow")}</Text>
                </Pressable>
              ))
            ) : (
              <Text style={[styles.searchSectionEmpty, { color: colors.mutedText }]}>{t("buyNowResultsEmpty")}</Text>
            )}
          </View>
        </ScrollView>
      ) : (
        <>
          <View style={styles.animatedFeed}>
            <FlatList
              data={feedData}
              keyExtractor={(item) => `${activeSection}-${item.id}`}
              removeClippedSubviews={false}
              initialNumToRender={3}
              windowSize={5}
              renderItem={({ item }) => (
                <FeedCard
                  item={item}
                  pageHeight={liveCardHeight}
                  viewportWidth={windowWidth}
                  apiStatus={apiStatus}
                  bidReadinessReady={bidReadiness.ready}
                  getMaxBid={getMaxBid}
                  isShowReminderEnabled={isShowReminderEnabled}
                  saveMaxBid={saveMaxBid}
                  clearMaxBid={clearMaxBid}
                  section={activeSection}
                  autoplay={
                    activeSection === "live" &&
                    visibleLiveShowId === item.id &&
                    !(streamingProfile.hostBroadcasting && streamingProfile.showId === item.id)
                  }
                  currentBuyerName={currentBuyerName}
                  likeCount={item.likeCount ?? getShowLikeCount(item.id)}
                  liked={typeof item.likedByUser === "boolean" ? item.likedByUser : isShowLiked(item.id)}
                  overlayTopInset={topOverlayInset}
                  overlayBottomInset={bottomOverlayInset}
                  onOpenRoom={() => navigation.navigate("LiveShow", { showId: item.id })}
                  onOpenSellerProfile={(sellerName) => navigation.navigate("SellerStore", { sellerName })}
                  onQuickBid={async (showId, amount) => {
                    if (!bidReadiness.ready) {
                      navigation.navigate("BidReadiness", { redirectShowId: showId });
                      return;
                    }

                    let result;
                    try {
                      result = await placeBid(showId, amount);
                    } catch (error) {
                      const message = error instanceof Error ? error.message : "";
                      Alert.alert(
                        t("authFailed"),
                        message.includes("top bidder") ? t("alreadyTopBidderBody") : t("bidSyncFailedBody")
                      );
                      throw new Error("bid_sync_failed");
                    }
                    if (!bidAlertsDisabledByShow[showId]) {
                      Alert.alert(t("apiBidPlaced"), `${result.currentPrice.toFixed(2)} EUR`, [
                        {
                          text: t("keepBidAlerts")
                        },
                        {
                          text: t("disableBidAlertsForStream"),
                          onPress: async () => {
                            await AsyncStorage.setItem(bidAlertsDisabledKeyForShow(showId), "true");
                            setBidAlertsDisabledByShow((current) => ({
                              ...current,
                              [showId]: true
                            }));
                          }
                        }
                      ]);
                    }
                  }}
                  t={t}
                  toggleShowReminder={toggleShowReminder}
                  onToggleLike={() => void toggleShowLike(item.id)}
                />
              )}
              pagingEnabled={activeSection === "live"}
              decelerationRate="fast"
              snapToInterval={activeSection === "live" ? liveCardHeight : undefined}
              disableIntervalMomentum={activeSection === "live"}
              showsVerticalScrollIndicator={false}
              bounces
              alwaysBounceVertical
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewabilityConfig}
              contentContainerStyle={[
                styles.feedContent,
                activeSection === "live" && liveOverlayMode ? styles.feedContentLiveOverlay : null,
                activeSection === "scheduled" ? styles.feedContentScheduled : null,
                activeSection === "scheduled" ? { paddingTop: topOverlayInset + 12 } : null,
                feedData.length === 0 ? styles.feedContentEmpty : null
              ]}
              refreshControl={
                <RefreshControl
                  refreshing={apiStatus === "loading"}
                  onRefresh={refreshDiscoverShows}
                  tintColor={colors.primary}
                  progressViewOffset={16}
                />
              }
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <View style={styles.emptyStateCard}>
                    <Text style={styles.emptyStateTitle}>
                      {activeSection === "live" ? t("noLiveStreamTitle") : t("scheduled")}
                    </Text>
                    <Text style={styles.emptyStateBody}>
                      {activeSection === "live" ? t("noLiveStreamBody") : t("noScheduledStreamBody")}
                    </Text>
                    <Pressable style={styles.emptyRefreshButton} onPress={refreshDiscoverShows}>
                      <Text style={styles.emptyRefreshButtonText}>{t("refreshFeed")}</Text>
                    </Pressable>
                  </View>
                </View>
              }
            />
          </View>
        </>
      )}
    </Screen>
  );
};

const LiveAutoplayStage = React.memo(
  ({
    showId,
    serverUrl,
    viewerToken,
    pageHeight,
    audioMuted,
    t
  }: {
    showId: string;
    serverUrl: string;
    viewerToken: string;
    pageHeight: number;
    audioMuted: boolean;
    t: (key: string) => string;
  }) => (
    <LiveKitStage
      key={`${showId}-${viewerToken}-discover`}
      role="viewer"
      serverUrl={serverUrl}
      token={viewerToken}
      title={t("viewerBroadcast")}
      subtitle=""
      connectLabel={t("connectBroadcast")}
      disconnectLabel={t("disconnectBroadcast")}
      emptyTitle={t("viewerTokenMissingTitle")}
      emptyBody={t("viewerTokenMissingBody")}
      devBuildTitle={t("streamingDevBuildTitle")}
      devBuildBody={t("streamingDevBuildBody")}
      variant="immersive"
      videoHeight={pageHeight - 20}
      autoConnect
      hideControls
      audioMuted={audioMuted}
      overlayPointerEvents="box-none"
    />
  ),
  (prev, next) =>
    prev.showId === next.showId &&
    prev.serverUrl === next.serverUrl &&
    prev.viewerToken === next.viewerToken &&
    prev.pageHeight === next.pageHeight &&
    prev.audioMuted === next.audioMuted
);

const FeedCard = ({
  apiStatus,
  bidReadinessReady,
  clearMaxBid,
  getMaxBid,
  isShowReminderEnabled,
  item,
  onOpenRoom,
  onQuickBid,
  pageHeight,
  saveMaxBid,
  section,
  autoplay,
  currentBuyerName,
  likeCount,
  liked,
  viewportWidth,
  overlayTopInset,
  overlayBottomInset,
  t,
  toggleShowReminder,
  onToggleLike,
  onOpenSellerProfile
}: {
  apiStatus: "idle" | "loading" | "ready" | "fallback";
  bidReadinessReady: boolean;
  clearMaxBid: (showId: string, itemId: string) => Promise<void>;
  getMaxBid: (showId: string, itemId: string) => number | undefined;
  isShowReminderEnabled: (showId: string) => boolean;
  item: LiveShow;
  onOpenRoom: () => void;
  onQuickBid: (showId: string, amount: number) => Promise<void>;
  pageHeight: number;
  saveMaxBid: (showId: string, itemId: string, amount: number) => Promise<void>;
  section: DiscoverSection;
  autoplay: boolean;
  currentBuyerName: string;
  likeCount: number;
  liked: boolean;
  viewportWidth: number;
  overlayTopInset: number;
  overlayBottomInset: number;
  t: (key: string) => string;
  toggleShowReminder: (show: LiveShow) => Promise<boolean>;
  onToggleLike: () => void;
  onOpenSellerProfile: (sellerName: string) => void;
}) => {
  const isLive = item.status === "live" || item.auctionStatus === "live";
  const isCompactLiveCard = pageHeight < 430 || viewportWidth <= 360;
  const sortedItems = [...item.items].sort((left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0));
  const activeItem = sortedItems.find((queueItem) => queueItem.id === item.activeItemId);
  const [serverUrl, setServerUrl] = useState("");
  const [viewerToken, setViewerToken] = useState("");
  const [audioMuted, setAudioMuted] = useState(false);
  const [quickBidBusy, setQuickBidBusy] = useState(false);
  const [optimisticBid, setOptimisticBid] = useState<number | undefined>(item.currentBid ?? activeItem?.startPrice);
  const [showMaxBidModal, setShowMaxBidModal] = useState(false);
  const [selectedMaxBidItemId, setSelectedMaxBidItemId] = useState<string | null>(activeItem?.id ?? null);
  const [maxBidInput, setMaxBidInput] = useState("");
  const [timeLeftLabel, setTimeLeftLabel] = useState("--:--");
  const bidCtaScale = React.useRef(new Animated.Value(1)).current;
  const minIncrement = item.minIncrement ?? 1;
  const currentAmount = optimisticBid ?? item.currentBid ?? activeItem?.startPrice ?? 0;
  const quickBidAmount = currentAmount + minIncrement;
  const selectedMaxBidItem =
    sortedItems.find((queueItem) => queueItem.id === selectedMaxBidItemId) ?? activeItem;
  const savedMaxBid =
    selectedMaxBidItem && selectedMaxBidItem.mode === "auction"
      ? getMaxBid(item.id, selectedMaxBidItem.id)
      : undefined;
  const reminderEnabled = isShowReminderEnabled(item.id);
  const isTopBidder = Boolean(item.highestBidder && item.highestBidder === currentBuyerName);
  const timeRunningOut = timeLeftLabel !== "--:--" && timeLeftLabel !== "00:00"
    ? (() => {
        const [m, s] = timeLeftLabel.split(":").map(Number);
        return Number.isFinite(m) && Number.isFinite(s) && m === 0 && s <= 15;
      })()
    : timeLeftLabel === "00:00";

  useEffect(() => {
    setOptimisticBid(item.currentBid ?? activeItem?.startPrice);
  }, [activeItem?.startPrice, item.currentBid, item.id]);

  useEffect(() => {
    setSelectedMaxBidItemId(activeItem?.id ?? null);
  }, [activeItem?.id, item.id]);

  useEffect(() => {
    if (!item.auctionEndsAt || !isLive || !activeItem) {
      setTimeLeftLabel("--:--");
      return;
    }

    const updateCountdown = () => {
      const diff = new Date(item.auctionEndsAt!).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeftLabel("00:00");
        return;
      }

      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setTimeLeftLabel(`${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [activeItem, isLive, item.auctionEndsAt]);

  useEffect(() => {
    if (!autoplay || !isLive) {
      return;
    }

    let cancelled = false;

    const cached = discoverStreamingCache.get(item.id);
    if (cached) {
      setServerUrl(cached.serverUrl);
      setViewerToken(cached.viewerToken);
      return;
    }

    const inFlight =
      discoverStreamingPromiseCache.get(item.id) ??
      getStreamingCredentialsFromApi(item.id).then((credentials) => {
        discoverStreamingCache.set(item.id, {
          serverUrl: credentials.serverUrl,
          viewerToken: credentials.viewerToken
        });
        discoverStreamingPromiseCache.delete(item.id);
        return {
          serverUrl: credentials.serverUrl,
          viewerToken: credentials.viewerToken
        };
      }).catch((error) => {
        discoverStreamingPromiseCache.delete(item.id);
        throw error;
      });

    discoverStreamingPromiseCache.set(item.id, inFlight);

    inFlight
      .then((credentials) => {
        if (cancelled) {
          return;
        }

        setServerUrl(credentials.serverUrl);
        setViewerToken(credentials.viewerToken);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [autoplay, isLive, item.id]);

  useEffect(() => {
    if (!autoplay || !isLive) {
      return;
    }

    sendViewerHeartbeatToApi(item.id, "discover").catch(() => undefined);
    const timer = setInterval(() => {
      sendViewerHeartbeatToApi(item.id, "discover").catch(() => undefined);
    }, 5000);

    return () => {
      clearInterval(timer);
      clearViewerPresenceInApi(item.id).catch(() => undefined);
    };
  }, [autoplay, isLive, item.id]);

  const handleSaveMaxBid = async () => {
    if (!selectedMaxBidItem) {
      return;
    }

    if (!bidReadinessReady) {
      setShowMaxBidModal(false);
      onOpenRoom();
      return;
    }

    const amount = Number(maxBidInput);
    const selectedMinimum =
      selectedMaxBidItem.id === activeItem?.id && isLive
        ? quickBidAmount
        : (selectedMaxBidItem.startPrice ?? 0);

    if (!Number.isFinite(amount) || amount < selectedMinimum) {
      Alert.alert(t("authFailed"), t("maxBidMissingBody"));
      return;
    }

    try {
      await saveMaxBid(item.id, selectedMaxBidItem.id, amount);
    } catch {
      Alert.alert(t("authFailed"), t("maxBidSyncFailedBody"));
      return;
    }
    setShowMaxBidModal(false);
    Alert.alert(t("maxBidSet"), t("maxBidSavedBody"));
  };

  const triggerBidAnimation = () => {
    Animated.sequence([
      Animated.spring(bidCtaScale, {
        toValue: 0.95,
        useNativeDriver: true,
        speed: 22,
        bounciness: 6
      }),
      Animated.spring(bidCtaScale, {
        toValue: 1.04,
        useNativeDriver: true,
        speed: 20,
        bounciness: 8
      }),
      Animated.spring(bidCtaScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 18,
        bounciness: 6
      })
    ]).start();
  };

  const rightActions = [
    {
      key: "like",
      customIcon: (
        <View style={styles.likeIconWrap}>
          <MaterialCommunityIcons
            name={liked ? "heart" : "heart-outline"}
            size={22}
            color={liked ? "#FF5C93" : "#FFFFFF"}
          />
          <MaterialCommunityIcons name="gavel" size={12} color="#FFFFFF" style={styles.likeIconGavel} />
        </View>
      ),
      label: `${likeCount}`,
      onPress: onToggleLike
    },
    {
      key: "audio",
      icon: audioMuted ? "volume-x" : "volume-2",
      label: audioMuted ? "Unmute" : "Mute",
      onPress: () => setAudioMuted((current) => !current)
    },
    {
      key: "share",
      icon: "share",
      label: "Share",
      onPress: () =>
        Share.share({
          message: `Watch ${item.title} on BidWave`
        }).catch(() => undefined)
    }
  ] as const;

  const renderOverlay = () =>
    isLive ? (
      <View style={[styles.tiktokOverlay, { paddingTop: overlayTopInset, paddingBottom: overlayBottomInset }]}>
        <View style={styles.tiktokTopRow}>
          <View style={styles.creatorPill}>
            <View style={styles.creatorAvatar}>
              <Text style={styles.creatorAvatarText}>{item.sellerName.slice(0, 1)}</Text>
            </View>
            <View>
              <Text style={styles.creatorName}>{item.sellerName}</Text>
              <Text style={styles.creatorRating}>4.9</Text>
            </View>
          </View>
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>{t("liveNow")}</Text>
          </View>
        </View>

        <View style={styles.topStatRail}>
          <View style={styles.topStatPill}>
            <Feather name="users" size={15} color="#FFFFFF" />
            <Text style={styles.topStatText}>
              {item.viewers} {t("viewers")}
            </Text>
          </View>
        </View>

        <View style={styles.tiktokLowerOverlay}>
            <View style={[styles.tiktokBottomWrap, isCompactLiveCard ? styles.tiktokBottomWrapCompact : null]}>
            <View style={[styles.chatColumn, isCompactLiveCard ? styles.chatColumnCompact : null]}>
              <Text style={styles.streamTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                {item.title}
              </Text>
              <Text style={styles.streamMeta}>
                {t("by")} {item.sellerName} · {item.viewers} {t("viewers")}
              </Text>
              {!isCompactLiveCard ? (
                <Text style={styles.streamDescription} numberOfLines={2}>
                  {item.description}
                </Text>
              ) : null}
            </View>

            <View style={[styles.rightRail, isCompactLiveCard ? styles.rightRailCompact : null]}>
              {rightActions.map((action) => (
                <Pressable key={action.key} style={styles.actionRailItem} onPress={action.onPress}>
                  <View style={styles.actionRailIcon}>
                    {"customIcon" in action && action.customIcon ? (
                      action.customIcon
                    ) : (
                      <Feather
                        name={("icon" in action ? action.icon : "share") as any}
                        size={18}
                        color="#FFFFFF"
                      />
                    )}
                  </View>
                  <Text style={styles.actionRailLabel}>{action.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {activeItem ? (
            <View style={[styles.bidOverlayBar, isCompactLiveCard ? styles.bidOverlayBarCompact : null]}>
              <View style={[styles.bidInfo, isCompactLiveCard ? styles.bidInfoCompact : null]}>
                <Text style={styles.bidCurrentLabel}>{t("currentAuction")}</Text>
                <Text style={styles.bidCurrentLot} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68}>
                  {activeItem.title}
                </Text>
                <Text style={styles.bidAmount} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.64}>
                  {currentAmount.toFixed(0)}€
                </Text>
                <Text style={[styles.bidTime, timeRunningOut ? styles.bidTimeUrgent : null]}>{timeLeftLabel}</Text>
              </View>
              <Animated.View
                style={[
                  styles.bidCta,
                  isCompactLiveCard ? styles.bidCtaCompact : null,
                  quickBidBusy ? styles.bidCtaBusy : null,
                  { transform: [{ scale: bidCtaScale }] }
                ]}
              >
                <Pressable
                  style={styles.bidCtaPressable}
                  disabled={quickBidBusy || isTopBidder}
                  onPress={async () => {
                    if (quickBidBusy || isTopBidder) {
                      return;
                    }

                    setQuickBidBusy(true);
                    try {
                      setOptimisticBid(quickBidAmount);
                      await onQuickBid(item.id, quickBidAmount);
                      triggerBidAnimation();
                    } catch {
                      setOptimisticBid(item.currentBid ?? activeItem.startPrice);
                    } finally {
                      setQuickBidBusy(false);
                    }
                  }}
                >
                  <LinearGradient colors={["#14C9FF", "#7C5CFF", "#C06BFF"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bidCtaGlow}>
                    <View style={[styles.bidCtaInner, isCompactLiveCard ? styles.bidCtaInnerCompact : null]}>
                      <Text style={styles.bidCtaLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                        {isTopBidder ? t("topBidderLocked") : bidReadinessReady ? t("quickBid") : t("placeBid")}
                      </Text>
                      <Text style={styles.bidCtaText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.58}>
                        +{minIncrement.toFixed(2)} EUR
                      </Text>
                    </View>
                    <View style={[styles.bidCtaChip, isCompactLiveCard ? styles.bidCtaChipCompact : null]}>
                      <Text style={styles.bidCtaChipText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}>
                        {quickBidAmount.toFixed(2)}
                      </Text>
                    </View>
                  </LinearGradient>
                </Pressable>
              </Animated.View>
            </View>
          ) : null}
        </View>
      </View>
    ) : (
      <View style={styles.scheduledOverlay}>
        <Text style={styles.stageEyebrow}>{t("scheduled")}</Text>
        <Text style={styles.stageTitle}>{item.title}</Text>
        <NativePressable onPress={() => onOpenSellerProfile(item.sellerName)} style={styles.stageSellerLink}>
          <Text style={styles.stageSeller}>
            {t("by")} {item.sellerName}
          </Text>
          <Feather name="chevron-right" size={14} color="#7BE2FF" />
        </NativePressable>
      </View>
    );

  return (
    <View style={[styles.page, isLive ? { height: pageHeight } : styles.pageScheduled]}>
      {isLive ? (
        <NativePressable style={styles.liveFeedCard} onPress={onOpenRoom}>
          {autoplay ? (
            <>
              <LiveAutoplayStage
                showId={item.id}
                serverUrl={serverUrl}
                viewerToken={viewerToken}
                pageHeight={pageHeight}
                audioMuted={audioMuted}
                t={t}
              />
              <View pointerEvents="box-none" style={styles.discoverOverlayLayer}>
                {renderOverlay()}
              </View>
            </>
          ) : (
            <LinearGradient colors={item.coverTone} style={styles.livePreviewShell}>
              {renderOverlay()}
            </LinearGradient>
          )}
        </NativePressable>
      ) : (
        <LinearGradient colors={["#12091D", "#4C1E88", "#B15FFF"]} style={styles.scheduledFeedCard}>
          <View style={styles.scheduledTopRow}>
            <Text style={styles.scheduledTitle}>{item.title}</Text>
            <NativePressable onPress={() => onOpenSellerProfile(item.sellerName)} style={styles.scheduledSellerLink}>
              <Text style={styles.scheduledSeller}>
                {t("by")} {item.sellerName}
              </Text>
              <Feather name="chevron-right" size={14} color="#7BE2FF" />
            </NativePressable>
            <Text style={styles.tagline}>{t("scheduled")}</Text>
          </View>

          <View style={styles.middleBlock}>
            <Text style={styles.description}>{item.description}</Text>
            <Text style={styles.highlightMeta}>{item.startsAt}</Text>

            <Pressable
              style={[styles.reminderButton, reminderEnabled ? styles.reminderButtonActive : null]}
              onPress={async () => {
                try {
                  const enabled = await toggleShowReminder(item);
                  Alert.alert(
                    enabled ? t("reminderEnabledTitle") : t("reminderDisabledTitle"),
                    enabled ? t("reminderEnabledBody") : t("reminderDisabledBody")
                  );
                } catch {
                  Alert.alert(t("notificationPermissionTitle"), t("notificationPermissionBody"));
                }
              }}
            >
              <Feather name={reminderEnabled ? "bell" : "bell-off"} size={16} color="#FFFFFF" />
              <Text style={styles.reminderButtonText}>
                {reminderEnabled ? t("reminderOn") : t("notifyMe")}
              </Text>
            </Pressable>

            <Pressable style={styles.enterButton} onPress={onOpenRoom}>
              <Text style={styles.enterButtonText}>{t("openLineup")}</Text>
            </Pressable>

            <View style={styles.statsRow}>
              <View style={styles.statCardSolo}>
                <Text style={styles.statValue}>{item.items.length}</Text>
                <Text style={styles.statLabel}>{t("itemsQueued")}</Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      )}
      <Modal visible={showMaxBidModal} transparent animationType="fade" onRequestClose={() => setShowMaxBidModal(false)}>
        <View style={styles.maxBidModalBackdrop}>
          <View style={styles.maxBidModalCard}>
            <Text style={styles.maxBidModalTitle}>{t("maxBid")}</Text>
            <Text style={styles.maxBidModalBody}>{selectedMaxBidItem?.title ?? item.title}</Text>
            <TextInput
              value={maxBidInput}
              onChangeText={setMaxBidInput}
              placeholder={t("maxBidPlaceholder")}
              placeholderTextColor="#8C97B6"
              keyboardType="decimal-pad"
              inputAccessoryViewID={NUMERIC_KEYBOARD_ACCESSORY_ID}
              style={styles.maxBidModalInput}
            />
            <View style={styles.maxBidModalActions}>
              <Pressable style={styles.maxBidModalSecondaryButton} onPress={() => setShowMaxBidModal(false)}>
                <Text style={styles.maxBidModalSecondaryText}>{t("cancel")}</Text>
              </Pressable>
              <Pressable style={styles.maxBidModalPrimaryButton} onPress={handleSaveMaxBid}>
                <Text style={styles.maxBidModalPrimaryText}>
                  {savedMaxBid ? t("updateMaxBid") : t("setMaxBid")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <NumericKeyboardAccessory />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    backgroundColor: "#070511"
  },
  liveChrome: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40
  },
  inlineChrome: {
    paddingHorizontal: 12
  },
  searchShell: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    zIndex: 20
  },
  searchShellFloating: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 8
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  searchShellCompact: {
    paddingBottom: 8
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  searchInput: {
    minHeight: 52,
    borderRadius: 18,
    paddingHorizontal: 16,
    backgroundColor: "#161028",
    borderWidth: 1,
    borderColor: "rgba(140,120,255,0.22)",
    fontSize: 15
  },
  searchInputFlex: {
    flex: 1
  },
  searchInputCompact: {
    minHeight: 58,
    borderRadius: 20,
    paddingHorizontal: 18,
    backgroundColor: "rgba(18,13,34,0.88)",
    borderWidth: 1,
    borderColor: "rgba(141,245,255,0.18)",
    fontSize: 17
  },
  segmentShell: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    zIndex: 19
  },
  segmentShellFloating: {
    position: "absolute",
    top: 76,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 16
  },
  segmentRow: {
    flexDirection: "row",
    gap: 10
  },
  segmentShellCompact: {
    paddingBottom: 2
  },
  segmentRowCompact: {
    flexDirection: "row",
    gap: 10
  },
  segmentSlotCompact: {
    flex: 1
  },
  segmentButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center"
  },
  segmentButtonActive: {
    backgroundColor: "#EAFBFF"
  },
  segmentButtonCompact: {
    flex: 1,
    minHeight: 56,
    borderRadius: 20,
    backgroundColor: "rgba(16,13,28,0.86)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18
  },
  segmentText: {
    color: "#C7D5F6",
    fontSize: 15,
    fontWeight: "800"
  },
  segmentTextActive: {
    color: "#11122C"
  },
  segmentTextCompact: {
    color: "#C7D5F6",
    fontSize: 18,
    fontWeight: "800"
  },
  animatedFeed: {
    flex: 1
  },
  feedContent: {
    paddingBottom: 90
  },
  feedContentLiveOverlay: {
    paddingBottom: 0
  },
  feedContentScheduled: {
    gap: 18,
    paddingBottom: 120
  },
  feedContentEmpty: {
    flexGrow: 1,
    justifyContent: "center"
  },
  page: {
    paddingHorizontal: 0,
    paddingBottom: 0
  },
  pageScheduled: {
    height: "auto",
    paddingBottom: 0
  },
  liveFeedCard: {
    flex: 1,
    position: "relative",
    borderRadius: 0,
    overflow: "hidden",
    backgroundColor: "#05050B"
  },
  livePreviewShell: {
    flex: 1,
    justifyContent: "space-between"
  },
  discoverOverlayLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 3
  },
  scheduledFeedCard: {
    borderRadius: 32,
    padding: 18,
    justifyContent: "flex-start",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(121,97,255,0.24)",
    marginHorizontal: 16,
    gap: 18
  },
  scheduledTopRow: {
    width: "100%",
    alignItems: "center",
    gap: 8
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "900",
    textAlign: "center"
  },
  scheduledTitle: {
    color: "#FFFFFF",
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "900",
    textAlign: "center"
  },
  scheduledSeller: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
    textAlign: "center"
  },
  scheduledSellerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(123,226,255,0.42)",
    backgroundColor: "rgba(7,16,31,0.22)"
  },
  tagline: {
    color: "#8DF5FF",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
    textAlign: "center"
  },
  statusLabel: {
    color: "#D7F8FF",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    maxWidth: 220
  },
  tiktokOverlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 12,
    backgroundColor: "rgba(5,5,11,0.1)"
  },
  tiktokTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10
  },
  topStatRail: {
    alignItems: "flex-end",
    marginTop: 8
  },
  topStatPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(8,10,20,0.72)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)"
  },
  topStatText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  tiktokLowerOverlay: {
    gap: 10,
    justifyContent: "flex-end"
  },
  topLeftRail: {
    flex: 1
  },
  topRightRail: {
    alignItems: "flex-end"
  },
  creatorPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
    maxWidth: "68%"
  },
  creatorAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center"
  },
  creatorAvatarText: {
    color: "#11122C",
    fontSize: 13,
    fontWeight: "900"
  },
  creatorName: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  creatorRating: {
    color: "#E8EEFF",
    fontSize: 11,
    fontWeight: "700"
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "rgba(255,76,91,0.92)",
    alignSelf: "flex-start"
  },
  liveBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900"
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(8,10,20,0.72)"
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#FF5F8F"
  },
  livePillText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900"
  },
  overlayStat: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(8,10,20,0.72)"
  },
  overlayStatText: {
    color: "#F5FBFF",
    fontSize: 12,
    fontWeight: "800"
  },
  centerBanner: {
    alignSelf: "center",
    maxWidth: "86%",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: "rgba(32,24,58,0.76)",
    alignItems: "center"
  },
  bottomAuctionBanner: {
    alignSelf: "flex-start",
    maxWidth: "62%",
    marginTop: 14,
    marginBottom: 10,
    marginLeft: 4,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: "rgba(32,24,58,0.76)",
    alignItems: "flex-start"
  },
  centerBannerLabel: {
    color: "#E0E8FF",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 4
  },
  centerBannerValue: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    textAlign: "center"
  },
  tiktokBottomWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12
  },
  tiktokBottomWrapCompact: {
    alignItems: "flex-start",
    gap: 8
  },
  chatColumn: {
    flex: 1,
    maxWidth: "74%",
    justifyContent: "flex-end"
  },
  chatColumnCompact: {
    maxWidth: "70%"
  },
  streamTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900"
  },
  streamMeta: {
    color: "#D8E5FF",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 2
  },
  streamDescription: {
    color: "#FFFFFF",
    fontSize: 12,
    lineHeight: 16,
    marginTop: 4
  },
  rightRail: {
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8
  },
  rightRailCompact: {
    gap: 6
  },
  actionRailItem: {
    alignItems: "center",
    gap: 4
  },
  actionRailIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(10,12,24,0.6)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)"
  },
  actionRailLabel: {
    color: "#FFFFFF",
    fontSize: 9,
    fontWeight: "700"
  },
  likeIconWrap: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center"
  },
  likeIconGavel: {
    position: "absolute",
    right: 5,
    bottom: 5
  },
  bidOverlayBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2
  },
  bidOverlayBarCompact: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 6
  },
  bidInfo: {
    width: "33%",
    minWidth: 90
  },
  bidInfoCompact: {
    width: "100%",
    minWidth: 0
  },
  bidCurrentLabel: {
    color: "#C8D7FF",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8
  },
  bidCurrentLot: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    marginBottom: 2
  },
  bidAmount: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900"
  },
  bidTime: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700"
  },
  bidTimeUrgent: {
    color: "#FF7A7A"
  },
  bidCta: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#14C9FF",
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10
  },
  bidCtaCompact: {
    width: "100%"
  },
  bidCtaPressable: {
    flex: 1
  },
  bidCtaBusy: {
    opacity: 0.76
  },
  bidCtaGlow: {
    flex: 1,
    borderRadius: 22,
    padding: 1.5,
    flexDirection: "row",
    alignItems: "center"
  },
  bidCtaInner: {
    flex: 1,
    minHeight: 43,
    borderRadius: 22,
    backgroundColor: "rgba(10,12,24,0.9)",
    paddingHorizontal: 10,
    justifyContent: "center"
  },
  bidCtaInnerCompact: {
    minHeight: 40
  },
  bidCtaLabel: {
    color: "#8DF5FF",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  bidCtaText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900"
  },
  bidCtaChip: {
    marginRight: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(234,251,255,0.96)",
    minWidth: 70,
    maxWidth: 88,
    alignItems: "center",
    justifyContent: "center"
  },
  bidCtaChipCompact: {
    minWidth: 78,
    maxWidth: 96
  },
  bidCtaChipText: {
    color: "#11122C",
    fontSize: 13,
    fontWeight: "900"
  },
  scheduledOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 18
  },
  overlayTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900"
  },
  overlayMeta: {
    color: "#C7D5F6",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 4
  },
  stageEyebrow: {
    color: "#8DF5FF",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  stageTitle: {
    color: "#FFFFFF",
    fontSize: 34,
    lineHeight: 38,
    fontWeight: "900",
    marginTop: 8,
    textAlign: "center"
  },
  stageSeller: {
    color: "#D8E5FF",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 6,
    textAlign: "center"
  },
  stageSellerLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: "rgba(123,226,255,0.38)",
    backgroundColor: "rgba(7,16,31,0.16)"
  },
  middleBlock: {
    gap: 10,
    alignItems: "center",
    width: "100%"
  },
  highlightMeta: {
    color: "#D8E5FF",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center"
  },
  description: {
    color: "#E8EEFF",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 320
  },
  reminderButton: {
    minHeight: 42,
    borderRadius: 999,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: "rgba(8,10,20,0.48)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  reminderButtonActive: {
    borderColor: "rgba(141,245,255,0.32)",
    backgroundColor: "rgba(30,216,255,0.12)"
  },
  reminderButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  enterButton: {
    minHeight: 56,
    borderRadius: 20,
    backgroundColor: "#EAFBFF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    alignSelf: "center",
    minWidth: 220,
    paddingHorizontal: 20
  },
  enterButtonText: {
    color: "#11122C",
    fontSize: 18,
    fontWeight: "900"
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "center"
  },
  statCard: {
    minWidth: 138,
    borderRadius: 20,
    padding: 14,
    backgroundColor: "rgba(8,10,20,0.52)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)"
  },
  statCardSolo: {
    minWidth: 160,
    borderRadius: 20,
    padding: 14,
    backgroundColor: "rgba(8,10,20,0.52)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    alignItems: "center"
  },
  statValue: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900"
  },
  statLabel: {
    color: "#C7D5F6",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  maxBidModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(4,4,12,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  maxBidModalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    padding: 20,
    backgroundColor: "#140E24",
    borderWidth: 1,
    borderColor: "rgba(141,245,255,0.16)",
    gap: 14
  },
  maxBidModalTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900"
  },
  maxBidModalBody: {
    color: "#C7D5F6",
    fontSize: 15,
    lineHeight: 22
  },
  maxBidModalInput: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 16,
    backgroundColor: "#1B1430",
    borderWidth: 1,
    borderColor: "rgba(140,120,255,0.22)",
    color: "#FFFFFF",
    fontSize: 16
  },
  maxBidModalActions: {
    flexDirection: "row",
    gap: 10
  },
  maxBidModalSecondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.02)"
  },
  maxBidModalSecondaryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800"
  },
  maxBidModalPrimaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#5ED6FF"
  },
  maxBidModalPrimaryText: {
    color: "#07101F",
    fontSize: 15,
    fontWeight: "900"
  },
  resultsContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 120
  },
  resultsHeader: {
    gap: 4,
    marginBottom: 8
  },
  searchSection: {
    gap: 10
  },
  searchSectionTitle: {
    fontSize: 20,
    fontWeight: "900"
  },
  searchSectionEmpty: {
    fontSize: 14,
    lineHeight: 20
  },
  resultsEyebrow: {
    color: "#8DF5FF",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  resultsTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900"
  },
  resultCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 16,
    gap: 6
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  resultMeta: {
    fontSize: 13,
    lineHeight: 18
  },
  resultTag: {
    fontSize: 13,
    fontWeight: "800",
    marginTop: 4
  },
  emptyState: {
    flex: 1,
    minHeight: 380,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 16
  },
  emptyStateCard: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    alignSelf: "center",
    gap: 16
  },
  emptyStateTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900",
    textAlign: "center"
  },
  emptyStateBody: {
    color: "#C7D5F6",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    maxWidth: 340,
    alignSelf: "center"
  },
  emptyRefreshButton: {
    minHeight: 52,
    paddingHorizontal: 22,
    borderRadius: 18,
    backgroundColor: "#EAFBFF",
    alignItems: "center",
    justifyContent: "center"
  },
  emptyRefreshButtonText: {
    color: "#11122C",
    fontSize: 16,
    fontWeight: "900"
  }
});
