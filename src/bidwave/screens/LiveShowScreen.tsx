import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from "react-native";
import { CommonActions, RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LiveKitStage } from "../components/LiveKitStage";
import { Screen } from "../components/Screen";
import { TransientNotice } from "../components/TransientNotice";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { clearViewerPresenceInApi, sendViewerHeartbeatToApi } from "../lib/api";
import { RootStackParamList } from "../types";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

const bidAlertsDisabledKeyForShow = (showId: string) => `bidwave-disable-bid-alerts-${showId}`;

export const LiveShowScreen = () => {
  const { colors } = useTheme();
  const { height: windowHeight, width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    bidReadiness,
    closeAuctionAndSettleWinner,
    clearMaxBid,
    generateStreamingCredentials,
    getMaxBid,
    isShowReminderEnabled,
    placeBid,
    currentBuyerName,
    refreshShow,
    saveMaxBid,
    t,
    getShowById,
    getChatMessages,
    sendChatMessage,
    toggleShowReminder
  } =
    useApp();
  const route = useRoute<RouteProp<RootStackParamList, "LiveShow">>();
  const show = getShowById(route.params.showId);
  const [loadingMissingShow, setLoadingMissingShow] = useState(false);
  const [currentBid, setCurrentBid] = useState(show?.currentBid ?? 0);
  const [customBid, setCustomBid] = useState("");
  const [bidAlertsDisabled, setBidAlertsDisabled] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [timeLeftLabel, setTimeLeftLabel] = useState("--:--");
  const [serverUrl, setServerUrl] = useState("");
  const [viewerToken, setViewerToken] = useState("");
  const [fullScreenVisible, setFullScreenVisible] = useState(false);
  const [showMaxBidModal, setShowMaxBidModal] = useState(false);
  const [selectedMaxBidItemId, setSelectedMaxBidItemId] = useState<string | null>(null);
  const [maxBidInput, setMaxBidInput] = useState("");
  const [winnerNotice, setWinnerNotice] = useState("");
  const [lastWinnerKey, setLastWinnerKey] = useState("");
  const [timeRunningOut, setTimeRunningOut] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);
  const quickBidScale = React.useRef(new Animated.Value(1)).current;

  const nextBid = useMemo(() => {
    const increment = show?.minIncrement ?? 1;
    return (currentBid + increment).toFixed(2);
  }, [currentBid, show?.minIncrement]);

  const roomMessages = show ? getChatMessages(show.id) : [];
  const overlayMessages = roomMessages.filter((message) => message.kind !== "system").slice(-3);

  useEffect(() => {
    if (show || loadingMissingShow) {
      return;
    }

    let active = true;
    setLoadingMissingShow(true);
    refreshShow(route.params.showId)
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setLoadingMissingShow(false);
        }
      });

    return () => {
      active = false;
    };
  }, [loadingMissingShow, refreshShow, route.params.showId, show]);

  useEffect(() => {
    if (!show?.id) {
      setBidAlertsDisabled(false);
      return;
    }

    AsyncStorage.getItem(bidAlertsDisabledKeyForShow(show.id)).then((stored) => {
      setBidAlertsDisabled(stored === "true");
    });
  }, [show?.id]);

  useEffect(() => {
    if (!show || !(show.status === "live" || show.auctionStatus === "live")) {
      return;
    }

    let cancelled = false;

    generateStreamingCredentials(show.id)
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
  }, [generateStreamingCredentials, show?.auctionStatus, show?.id, show?.status]);

  useEffect(() => {
    if (!show || !(show.status === "live" || show.auctionStatus === "live")) {
      return;
    }

    sendViewerHeartbeatToApi(show.id, "live_show").catch(() => undefined);
    const timer = setInterval(() => {
      sendViewerHeartbeatToApi(show.id, "live_show").catch(() => undefined);
    }, 5000);

    return () => {
      clearInterval(timer);
      clearViewerPresenceInApi(show.id).catch(() => undefined);
    };
  }, [show?.auctionStatus, show?.id, show?.status]);

  useEffect(() => {
    setCurrentBid(show?.currentBid ?? 0);
  }, [show?.currentBid, show?.id]);

  useEffect(() => {
    if (!show) {
      return;
    }

    refreshShow(show.id);
    const timer = setInterval(() => {
      refreshShow(show.id);
    }, 1000);

    return () => clearInterval(timer);
  }, [show?.id]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!show?.auctionEndsAt) {
      setTimeLeftLabel("--:--");
      setTimeRunningOut(false);
      return;
    }

    const updateCountdown = () => {
      const diff = new Date(show.auctionEndsAt!).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeftLabel("00:00");
        setTimeRunningOut(true);
        return;
      }

      const minutes = Math.floor(diff / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setTimeLeftLabel(`${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
      setTimeRunningOut(diff <= 15000);
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [show?.auctionEndsAt]);

  const minimumBidAmount = Number(nextBid);
  const activeItem = show?.items.find((item) => item.id === show.activeItemId);
  const streamIsLive = show?.status === "live" || show?.auctionStatus === "live";
  const selectedMaxBidItem = show?.items.find((item) => item.id === selectedMaxBidItemId) ?? activeItem;
  const savedMaxBid = show && selectedMaxBidItem ? getMaxBid(show.id, selectedMaxBidItem.id) : undefined;
  const reminderEnabled = show ? isShowReminderEnabled(show.id) : false;
  const isTopBidder = Boolean(show?.highestBidder && show.highestBidder === currentBuyerName);
  const leadingBidderLabel = show?.highestBidder ?? t("noBidsYet");
  const viewerCredentialsReady = Boolean(serverUrl.trim() && viewerToken.trim());
  const compactFullScreen = windowWidth <= 390 || windowHeight <= 760;

  const handleExitFullScreen = () => {
    setFullScreenVisible(false);
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: "MainTabs", params: { screen: "Discover" } }]
      })
    );
  };

  const rightActions = [
    {
      icon: audioMuted ? "volume-x" : "volume-2",
      label: audioMuted ? "Unmute" : "Mute",
      onPress: () => setAudioMuted((current) => !current)
    },
    {
      icon: "share",
      label: "Share",
      onPress: () =>
        Share.share({
          message: `Watch ${show?.title ?? "BidWave"} on BidWave`
        }).catch(() => undefined)
    }
  ] as const;

  const fullScreenQuickBidAmount = Number(nextBid);

  useEffect(() => {
    if (streamIsLive) {
      setFullScreenVisible(true);
    }
  }, [show?.id, streamIsLive]);

  useEffect(() => {
    if (!show || !streamIsLive || viewerCredentialsReady) {
      return;
    }

    let cancelled = false;
    const retry = setInterval(() => {
      generateStreamingCredentials(show.id)
        .then((credentials) => {
          if (cancelled) {
            return;
          }

          setServerUrl(credentials.serverUrl);
          setViewerToken(credentials.viewerToken);
        })
        .catch(() => undefined);
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(retry);
    };
  }, [generateStreamingCredentials, show, streamIsLive, viewerCredentialsReady]);

  useEffect(() => {
    setSelectedMaxBidItemId(activeItem?.id ?? null);
  }, [activeItem?.id, show?.id]);

  useEffect(() => {
    if (!show || show.auctionStatus !== "ended" || !activeItem || !show.highestBidder) {
      return;
    }

    const winnerKey = `${show.id}:${activeItem.id}:${show.highestBidder}:${show.currentBid ?? 0}`;
    if (winnerKey === lastWinnerKey) {
      return;
    }

    setLastWinnerKey(winnerKey);
    setWinnerNotice(`${activeItem.title} won by ${show.highestBidder} for ${(show.currentBid ?? 0).toFixed(2)} EUR`);
    const timeout = setTimeout(() => setWinnerNotice(""), 5000);
    return () => clearTimeout(timeout);
  }, [activeItem, lastWinnerKey, show]);

  const handleBidSuccess = async (amount: number, title: string) => {
    if (bidAlertsDisabled) {
      return;
    }

    Alert.alert(title, `${amount.toFixed(2)} EUR`, [
      {
        text: t("keepBidAlerts")
      },
      {
        text: t("disableBidAlertsForStream"),
        onPress: async () => {
          setBidAlertsDisabled(true);
          if (show?.id) {
            await AsyncStorage.setItem(bidAlertsDisabledKeyForShow(show.id), "true");
          }
        }
      }
    ]);
  };

  const triggerQuickBidAnimation = () => {
    Animated.sequence([
      Animated.spring(quickBidScale, {
        toValue: 0.94,
        useNativeDriver: true,
        speed: 22,
        bounciness: 6
      }),
      Animated.spring(quickBidScale, {
        toValue: 1.05,
        useNativeDriver: true,
        speed: 20,
        bounciness: 8
      }),
      Animated.spring(quickBidScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 18,
        bounciness: 6
      })
    ]).start();
  };

  const submitBid = async (amount: number, title: string) => {
    if (!bidReadiness.ready) {
      navigation.navigate("BidReadiness", { redirectShowId: show?.id });
      return;
    }

    if (amount < minimumBidAmount) {
      Alert.alert(t("enterValidBid"), `${t("bidTooLowAmount")} ${minimumBidAmount.toFixed(2)} EUR`);
      return;
    }

    let result;
    try {
      result = await placeBid(show!.id, amount);
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      Alert.alert(
        t("authFailed"),
        message.includes("top bidder") ? t("alreadyTopBidderBody") : t("bidSyncFailedBody")
      );
      return;
    }
    triggerQuickBidAnimation();
    setCurrentBid(result.currentPrice);
    setCustomBid("");
    await handleBidSuccess(result.currentPrice, title);
  };

  const handleSettleWinner = async () => {
    if (!bidReadiness.ready) {
      navigation.navigate("BidReadiness", { redirectShowId: show?.id });
      return;
    }

    const settlement = await closeAuctionAndSettleWinner(show!.id);
    Alert.alert(t("settlementComplete"), `${settlement.order.totalLabel} · ${settlement.order.showTitle}`);
  };

  const handleSaveMaxBid = async () => {
    if (!show || !selectedMaxBidItem) {
      return;
    }

    if (!bidReadiness.ready) {
      setShowMaxBidModal(false);
      navigation.navigate("BidReadiness", { redirectShowId: show.id });
      return;
    }

    const amount = Number(maxBidInput);
    const minimumForItem =
      selectedMaxBidItem.id === activeItem?.id && streamIsLive
        ? minimumBidAmount
        : (selectedMaxBidItem.startPrice ?? 0);

    if (!Number.isFinite(amount) || amount < minimumForItem) {
      Alert.alert(t("authFailed"), t("maxBidMissingBody"));
      return;
    }

    try {
      await saveMaxBid(show.id, selectedMaxBidItem.id, amount);
    } catch {
      Alert.alert(t("authFailed"), t("maxBidSyncFailedBody"));
      return;
    }
    setShowMaxBidModal(false);
    Alert.alert(t("maxBidSet"), t("maxBidSavedBody"));
  };

  if (!show) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={{ color: colors.text }}>
            {loadingMissingShow ? t("loadingShow") : t("showNotFound")}
          </Text>
        </View>
      </Screen>
    );
  }

  const stageColors: readonly [string, string, string] =
    show.status === "live"
      ? ["#07101F", "#0E69DB", "#18DEFF"]
      : ["#12091D", "#4C1E88", "#B15FFF"];

  const renderViewerOverlay = (fullScreen = false) => {
    if (fullScreen) {
      return (
        <View
          style={[
            styles.streamOverlay,
            styles.streamOverlayFull,
            {
              paddingTop: Math.max(insets.top + 10, 20),
              paddingBottom: 88 + insets.bottom
            }
          ]}
        >
          <View style={styles.fullScreenFeedTopRow}>
            <View style={[styles.overlayCreatorPill, compactFullScreen ? styles.overlayCreatorPillCompact : null]}>
              <View style={[styles.overlayCreatorAvatar, compactFullScreen ? styles.overlayCreatorAvatarCompact : null]}>
                <Text style={styles.overlayCreatorAvatarText}>{show.sellerName.slice(0, 1)}</Text>
              </View>
              <View style={styles.overlayCreatorCopy}>
                <Text
                  style={[styles.overlayCreatorName, compactFullScreen ? styles.overlayCreatorNameCompact : null]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.66}
                >
                  {show.sellerName}
                </Text>
                <Text style={[styles.overlayCreatorRating, compactFullScreen ? styles.overlayCreatorRatingCompact : null]}>4.9</Text>
              </View>
            </View>

            <View style={styles.fullScreenTopBadges}>
              <Pressable
                style={[styles.overlayCloseButton, compactFullScreen ? styles.overlayCloseButtonCompact : null]}
                onPress={handleExitFullScreen}
              >
                <Feather name="x" size={compactFullScreen ? 24 : 28} color="#FFFFFF" />
              </Pressable>
              <View style={[styles.overlayLivePill, compactFullScreen ? styles.overlayLivePillCompact : null]}>
                <View style={styles.overlayLiveDot} />
                <Text style={styles.overlayLiveText}>{t("liveNow")}</Text>
              </View>
            </View>
          </View>

          <View style={styles.fullScreenFeedBottom}>
            <View style={[styles.overlayBottomContent, styles.overlayBottomContentCompact]}>
              <View style={[styles.overlayShowCopy, styles.overlayShowCopyFull]}>
                <Text
                  style={[
                    styles.overlayShowTitle,
                    styles.overlayShowTitleFull,
                    compactFullScreen ? styles.overlayShowTitleCompact : null
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.54}
                >
                  {show.title}
                </Text>
                <Text
                  style={[
                    styles.overlayShowMeta,
                    styles.overlayShowMetaFull,
                    compactFullScreen ? styles.overlayShowMetaCompact : null
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                >
                  {t("by")} {show.sellerName} · {show.viewers} {t("viewers")}
                </Text>
                {!compactFullScreen && show.description ? (
                  <Text style={styles.overlayShowDescription} numberOfLines={2}>
                    {show.description}
                  </Text>
                ) : null}
              </View>

              <View style={[styles.overlayActionsRail, styles.overlayActionsRailCompact]}>
                {rightActions.map((action) => (
                  <Pressable key={action.label} style={styles.actionRailItem} onPress={action.onPress}>
                    <View style={[styles.actionRailIcon, styles.actionRailIconCompact]}>
                      <Feather name={action.icon as any} size={16} color="#FFFFFF" />
                    </View>
                    <Text style={[styles.actionRailLabel, styles.actionRailLabelCompact]}>{action.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {activeItem ? (
              <View style={[styles.overlayBidBar, styles.overlayBidBarCompact]}>
                <View style={[styles.overlayBidInfo, styles.overlayBidInfoCompact]}>
                  <Text style={styles.auctionOverlayEyebrow}>{t("currentAuction")}</Text>
                  <Text
                    style={[styles.overlayBidLotTitle, compactFullScreen ? styles.overlayBidLotTitleCompact : null]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.52}
                  >
                    {activeItem.title}
                  </Text>
                  <Text
                    style={[styles.auctionOverlayValue, compactFullScreen ? styles.auctionOverlayValueCompact : null]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.52}
                  >
                    {currentBid.toFixed(2)} EUR
                  </Text>
                  <Text
                    style={[
                      styles.auctionOverlayMeta,
                      compactFullScreen ? styles.auctionOverlayMetaCompact : null,
                      timeRunningOut ? styles.overlayInfoTextUrgent : null
                    ]}
                  >
                    {t("endsIn")} {timeLeftLabel}
                  </Text>
                </View>

                <View style={[styles.overlayBidActions, styles.overlayBidActionsCompact]}>
                  <Animated.View style={{ transform: [{ scale: quickBidScale }] }}>
                    <Pressable
                      style={[
                        styles.overlayQuickBidButton,
                        styles.overlayQuickBidButtonCompact,
                        { backgroundColor: isTopBidder ? "rgba(255,255,255,0.14)" : colors.primary }
                      ]}
                      disabled={isTopBidder}
                      onPress={() => submitBid(fullScreenQuickBidAmount, t("apiBidPlaced"))}
                    >
                      <Text style={[styles.overlayQuickBidText, styles.overlayQuickBidTextCompact]}>
                        {isTopBidder ? t("topBidderLocked") : t("quickBid")}
                      </Text>
                    </Pressable>
                  </Animated.View>

                  <View style={[styles.overlayNextBidPill, styles.overlayNextBidPillCompact]}>
                    <Text
                      style={[styles.overlayNextBidText, styles.overlayNextBidTextCompact]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.6}
                    >
                      {nextBid} EUR
                    </Text>
                  </View>

                  <Pressable
                    style={[styles.overlayMaxBidButton, styles.overlayMaxBidButtonCompact, { borderColor: colors.primary }]}
                    onPress={() => {
                      if (!bidReadiness.ready) {
                        navigation.navigate("BidReadiness", { redirectShowId: show.id });
                        return;
                      }

                      const currentItemMaxBid = getMaxBid(show.id, activeItem.id);
                      setSelectedMaxBidItemId(activeItem.id);
                      setMaxBidInput(currentItemMaxBid ? currentItemMaxBid.toFixed(2) : minimumBidAmount.toFixed(2));
                      setShowMaxBidModal(true);
                    }}
                  >
                    <Text style={[styles.overlayMaxBidText, styles.overlayMaxBidTextCompact]} numberOfLines={1}>
                      {savedMaxBid ? t("updateMaxBid") : t("setMaxBid")}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.streamOverlay,
          {
            paddingTop: Math.max(insets.top + 10, 42),
            paddingBottom: 110 + insets.bottom
          }
        ]}
      >
      <View style={styles.streamOverlayTop}>
        <View style={[styles.overlayCreatorPill, fullScreen && compactFullScreen ? styles.overlayCreatorPillCompact : null]}>
          <View style={[styles.overlayCreatorAvatar, fullScreen && compactFullScreen ? styles.overlayCreatorAvatarCompact : null]}>
            <Text style={styles.overlayCreatorAvatarText}>{show.sellerName.slice(0, 1)}</Text>
          </View>
          <View style={styles.overlayCreatorCopy}>
            <Text
              style={[styles.overlayCreatorName, fullScreen && compactFullScreen ? styles.overlayCreatorNameCompact : null]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.66}
            >
              {show.sellerName}
            </Text>
            <Text style={[styles.overlayCreatorRating, fullScreen && compactFullScreen ? styles.overlayCreatorRatingCompact : null]}>4.9</Text>
          </View>
        </View>
        <View style={[styles.overlayInfoCluster, fullScreen && compactFullScreen ? styles.overlayInfoClusterCompact : null]}>
          {fullScreen ? (
            <Pressable
              style={[styles.overlayCloseButton, compactFullScreen ? styles.overlayCloseButtonCompact : null]}
              onPress={handleExitFullScreen}
            >
              <Feather name="x" size={28} color="#FFFFFF" />
            </Pressable>
          ) : null}
          <View style={[styles.overlayLivePill, fullScreen && compactFullScreen ? styles.overlayLivePillCompact : null]}>
            <View style={styles.overlayLiveDot} />
            <Text style={styles.overlayLiveText}>{t("liveNow")}</Text>
          </View>
          <View style={[styles.overlayInfoPill, fullScreen && compactFullScreen ? styles.overlayInfoPillCompact : null]}>
            <Feather name="users" size={12} color="#F5FBFF" />
            <Text style={styles.overlayInfoText}>
              {show.viewers} {t("viewers")}
            </Text>
          </View>
          {activeItem ? (
            <View style={[styles.overlayInfoPill, fullScreen && compactFullScreen ? styles.overlayInfoPillCompact : null]}>
              <Feather name="clock" size={12} color="#F5FBFF" />
              <Text style={[styles.overlayInfoText, timeRunningOut ? styles.overlayInfoTextUrgent : null]}>
                {t("endsIn")} {timeLeftLabel}
              </Text>
            </View>
          ) : null}
          {activeItem && !(fullScreen && compactFullScreen) ? (
            <View style={[styles.overlayInfoPill, fullScreen && compactFullScreen ? styles.overlayInfoPillCompact : null]}>
              <Feather name="award" size={12} color="#F5FBFF" />
              <Text style={styles.overlayInfoText}>
                {t("leadingBidder")}: {leadingBidderLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      <View style={[styles.streamOverlayBottom, fullScreen && compactFullScreen ? styles.streamOverlayBottomCompact : null]}>
        {winnerNotice ? (
          <View style={[styles.winnerOverlayBubble, fullScreen ? styles.winnerOverlayBubbleFull : null]}>
            <Feather name="award" size={15} color="#FFF4B0" />
            <Text style={styles.winnerOverlayText}>{winnerNotice}</Text>
          </View>
        ) : null}
        <View
          style={[
            styles.overlayBottomContent,
            fullScreen ? styles.overlayBottomContentFull : null,
            fullScreen && compactFullScreen ? styles.overlayBottomContentCompact : null
          ]}
        >
          <View style={[styles.overlayShowCopy, fullScreen ? styles.overlayShowCopyFull : null]}>
            <Text
              style={[
                styles.overlayShowTitle,
                fullScreen ? styles.overlayShowTitleFull : null,
                fullScreen && compactFullScreen ? styles.overlayShowTitleCompact : null
              ]}
              numberOfLines={fullScreen && compactFullScreen ? 1 : 2}
              adjustsFontSizeToFit
              minimumFontScale={0.54}
            >
              {show.title}
            </Text>
            <Text
              style={[
                styles.overlayShowMeta,
                fullScreen ? styles.overlayShowMetaFull : null,
                fullScreen && compactFullScreen ? styles.overlayShowMetaCompact : null
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
                {t("by")} {show.sellerName} · {show.viewers} {t("viewers")}
              </Text>
            {show.description && !fullScreen ? (
              <Text
                style={[styles.overlayShowDescription, fullScreen ? styles.overlayShowDescriptionFull : null]}
                numberOfLines={fullScreen ? 1 : 2}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {show.description}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.overlayActionsRail,
              fullScreen ? styles.overlayActionsRailFull : null,
              fullScreen && compactFullScreen ? styles.overlayActionsRailCompact : null
            ]}
          >
            {rightActions.map((action) => (
              <Pressable key={action.label} style={styles.actionRailItem} onPress={action.onPress}>
                <View style={[styles.actionRailIcon, fullScreen && compactFullScreen ? styles.actionRailIconCompact : null]}>
                  <Feather name={action.icon as any} size={fullScreen && compactFullScreen ? 16 : 18} color="#FFFFFF" />
                </View>
                {!(fullScreen && compactFullScreen) ? (
                  <Text style={[styles.actionRailLabel, fullScreen && compactFullScreen ? styles.actionRailLabelCompact : null]}>
                    {action.label}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </View>

        {activeItem ? (
          <View
            style={[
              styles.overlayBidBar,
              fullScreen ? styles.overlayBidBarFull : null,
              fullScreen && compactFullScreen ? styles.overlayBidBarCompact : null
            ]}
          >
            <View style={[styles.overlayBidInfo, fullScreen && compactFullScreen ? styles.overlayBidInfoCompact : null]}>
              <Text style={styles.auctionOverlayEyebrow}>{t("currentAuction")}</Text>
              <Text
                style={[
                  styles.overlayBidLotTitle,
                  fullScreen ? styles.overlayBidLotTitleFull : null,
                  fullScreen && compactFullScreen ? styles.overlayBidLotTitleCompact : null
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.52}
              >
                {activeItem.title}
              </Text>
              <Text
                style={[
                  styles.auctionOverlayValue,
                  fullScreen ? styles.auctionOverlayValueFull : null,
                  fullScreen && compactFullScreen ? styles.auctionOverlayValueCompact : null
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.52}
              >
                {currentBid.toFixed(2)} EUR
              </Text>
              <Text
                style={[
                  styles.auctionOverlayMeta,
                  fullScreen && compactFullScreen ? styles.auctionOverlayMetaCompact : null,
                  timeRunningOut ? styles.overlayInfoTextUrgent : null
                ]}
              >
                {t("endsIn")} {timeLeftLabel}
              </Text>
            </View>

            <View style={[styles.overlayBidActions, fullScreen && compactFullScreen ? styles.overlayBidActionsCompact : null]}>
              {fullScreen ? (
                <Animated.View style={{ transform: [{ scale: quickBidScale }] }}>
                  <Pressable
                    style={[
                      styles.overlayQuickBidButton,
                      fullScreen && compactFullScreen ? styles.overlayQuickBidButtonCompact : null,
                      { backgroundColor: isTopBidder ? "rgba(255,255,255,0.14)" : colors.primary }
                    ]}
                    disabled={isTopBidder}
                    onPress={() => submitBid(Number(nextBid), t("apiBidPlaced"))}
                  >
                    <Text
                      style={[
                        styles.overlayQuickBidText,
                        fullScreen && compactFullScreen ? styles.overlayQuickBidTextCompact : null
                      ]}
                    >
                      {isTopBidder ? t("topBidderLocked") : t("quickBid")}
                    </Text>
                  </Pressable>
                </Animated.View>
              ) : null}
              <View
                style={[
                  styles.overlayNextBidPill,
                  fullScreen ? styles.overlayNextBidPillFull : null,
                  fullScreen && compactFullScreen ? styles.overlayNextBidPillCompact : null
                ]}
              >
                <Text
                  style={[
                    styles.overlayNextBidText,
                    fullScreen ? styles.overlayNextBidTextFull : null,
                    fullScreen && compactFullScreen ? styles.overlayNextBidTextCompact : null
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.55}
                >
                  {nextBid} EUR
                </Text>
              </View>
              {fullScreen ? (
                <Pressable
                  style={[
                    styles.overlayMaxBidButton,
                    fullScreen && compactFullScreen ? styles.overlayMaxBidButtonCompact : null,
                    { borderColor: colors.primary }
                  ]}
                  onPress={() => {
                    if (!bidReadiness.ready) {
                      navigation.navigate("BidReadiness", { redirectShowId: show.id });
                      return;
                    }

                    const currentItemMaxBid = getMaxBid(show.id, activeItem.id);
                    setSelectedMaxBidItemId(activeItem.id);
                    setMaxBidInput(currentItemMaxBid ? currentItemMaxBid.toFixed(2) : minimumBidAmount.toFixed(2));
                    setShowMaxBidModal(true);
                  }}
                >
                <Text
                  style={[
                    styles.overlayMaxBidText,
                    fullScreen ? styles.overlayMaxBidTextFull : null,
                    fullScreen && compactFullScreen ? styles.overlayMaxBidTextCompact : null
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.6}
                >
                  {savedMaxBid ? t("updateMaxBid") : t("setMaxBid")}
                </Text>
              </Pressable>
            ) : null}
            </View>
          </View>
        ) : null}
      </View>
      </View>
    );
  };

  return (
    <Screen style={styles.screen} avoidKeyboard={false}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        {!keyboardVisible && streamIsLive && !fullScreenVisible ? (
          <View style={styles.viewerHero}>
            <View style={styles.stageOverlayShell}>
              <LiveKitStage
                key={`${show.id}-${viewerToken}-inline`}
                role="viewer"
                serverUrl={serverUrl}
                token={viewerToken}
                title={t("viewerBroadcast")}
                subtitle={show.title}
                connectLabel={t("connectBroadcast")}
                disconnectLabel={t("disconnectBroadcast")}
                emptyTitle={t("viewerTokenMissingTitle")}
                emptyBody={t("viewerTokenMissingBody")}
                devBuildTitle={t("streamingDevBuildTitle")}
                devBuildBody={t("streamingDevBuildBody")}
                variant="immersive"
                videoHeight={340}
                autoConnect
                audioMuted={audioMuted}
              />
              <View pointerEvents="box-none" style={styles.stageOverlayAbsolute}>
                {renderViewerOverlay()}
              </View>
            </View>
            <Pressable
              style={[styles.fullScreenButtonTop, { borderColor: colors.primary }]}
              onPress={() => setFullScreenVisible(true)}
            >
              <Feather name="maximize" size={16} color={colors.primary} />
              <Text style={[styles.fullScreenButtonText, { color: colors.text }]}>{t("fullScreen")}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.middleContent}>
          <ScrollView
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {streamIsLive && activeItem ? (
              <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>{t("bidDeck")}</Text>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("placeBid")}</Text>
                </View>
                <View style={styles.backendChip}>
                  <Text style={styles.backendChipText}>{t("backendTarget")}</Text>
                </View>
              </View>

              {!bidReadiness.ready ? (
                <Pressable
                  style={[styles.readinessBanner, { borderColor: colors.primary }]}
                  onPress={() => navigation.navigate("BidReadiness", { redirectShowId: show.id })}
                >
                  <Text style={[styles.readinessBannerTitle, { color: colors.text }]}>
                    {t("bidReadinessNeededTitle")}
                  </Text>
                  <Text style={[styles.readinessBannerBody, { color: colors.mutedText }]}>
                    {t("bidReadinessNeededBody")}
                  </Text>
                </Pressable>
              ) : null}

              <View style={styles.mergedBidPanel}>
                <View style={styles.mergedBidTopRow}>
                  <View style={styles.quickBidCopy}>
                    <Text style={[styles.panelLabel, { color: colors.mutedText }]}>{t("currentAuction")}</Text>
                    <Text style={[styles.quickBidValue, { color: colors.text }]}>{currentBid.toFixed(2)} EUR</Text>
                    <Text style={[styles.quickBidSubline, { color: colors.mutedText }]}>
                      {t("nextBid")}: {nextBid} EUR
                    </Text>
                  </View>
                  <Animated.View style={{ transform: [{ scale: quickBidScale }] }}>
                  <Pressable
                    style={[styles.quickBidInlineButton, { backgroundColor: colors.primary }]}
                    disabled={isTopBidder}
                    onPress={() => submitBid(Number(nextBid), t("apiBidPlaced"))}
                  >
                    <Text style={styles.quickBidInlineButtonText}>
                      {isTopBidder ? t("topBidderLocked") : t("quickBid")}
                    </Text>
                  </Pressable>
                  </Animated.View>
                </View>
                <Pressable
                  style={[styles.settleButton, { borderColor: colors.primary }]}
                  onPress={handleSettleWinner}
                >
                  <Text style={[styles.settleButtonText, { color: colors.text }]}>{t("settleAuctionDemo")}</Text>
                </Pressable>
                <View style={styles.customBidRow}>
                  <TextInput
                    value={customBid}
                    onChangeText={setCustomBid}
                    placeholder={minimumBidAmount.toFixed(2)}
                    placeholderTextColor={colors.mutedText}
                    keyboardType="decimal-pad"
                    style={[styles.bidInput, styles.customBidInputCompact, { color: colors.text }]}
                  />
                  <Pressable
                    style={[styles.customBidButtonCompact, { backgroundColor: colors.warning }]}
                    disabled={isTopBidder}
                    onPress={() => submitBid(Number(customBid), t("customBidPlaced"))}
                  >
                    <Text style={styles.customBidButtonText}>
                      {isTopBidder ? t("topBidderLocked") : t("customBid")}
                    </Text>
                  </Pressable>
                </View>
                <View style={styles.infoCompactRow}>
                  <View style={styles.infoPill}>
                    <Feather name="zap" size={14} color={colors.primary} />
                    <Text style={[styles.infoPillText, { color: colors.text }]}>
                      {t("leadingBidder")}: {leadingBidderLabel}
                    </Text>
                  </View>
                  <View style={styles.infoPill}>
                    <Feather name="layers" size={14} color={colors.primary} />
                    <Text style={[styles.infoPillText, { color: colors.text }]}>
                      {show.items.length} {t("itemsQueued")}
                    </Text>
                  </View>
                </View>
              </View>
              </View>
            ) : null}

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>{t("itemsQueued")}</Text>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    {streamIsLive ? t("liveRoomQueueTitle") : t("queuedLots")}
                  </Text>
                </View>
              </View>
              {!streamIsLive ? (
                <Pressable
                  style={[styles.scheduledReminderButton, reminderEnabled ? styles.scheduledReminderButtonActive : null]}
                  onPress={async () => {
                    try {
                      const enabled = await toggleShowReminder(show);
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
                  <Text style={styles.scheduledReminderButtonText}>
                    {reminderEnabled ? t("reminderOn") : t("notifyMe")}
                  </Text>
                </Pressable>
              ) : null}
              <View style={styles.queueList}>
                {show.items.map((item, index) => (
                  <View key={item.id} style={styles.queueRow}>
                    <View style={styles.queueIndex}>
                      <Text style={styles.queueIndexText}>{index + 1}</Text>
                    </View>
                    <View style={styles.queueCopy}>
                      <Text style={[styles.queueTitle, { color: colors.text }]}>{item.title}</Text>
                      <Text style={[styles.queueMeta, { color: colors.mutedText }]}>
                        {item.mode === "auction" ? t("currentAuction") : t("buyNow")}
                      </Text>
                    </View>
                    {item.mode === "auction" ? (
                      <View style={styles.queueActionColumn}>
                        <Pressable
                          style={[styles.queueMaxBidButton, { borderColor: colors.primary }]}
                          onPress={() => {
                            if (!bidReadiness.ready) {
                              navigation.navigate("BidReadiness", { redirectShowId: show.id });
                              return;
                            }

                            const currentItemMaxBid = getMaxBid(show.id, item.id);
                            const minimumForItem =
                              item.id === activeItem?.id && streamIsLive
                                ? minimumBidAmount
                                : (item.startPrice ?? 0);
                            setSelectedMaxBidItemId(item.id);
                            setMaxBidInput(
                              currentItemMaxBid ? currentItemMaxBid.toFixed(2) : minimumForItem.toFixed(2)
                            );
                            setShowMaxBidModal(true);
                          }}
                        >
                          <Text style={[styles.queueMaxBidButtonText, { color: colors.text }]}>
                            {getMaxBid(show.id, item.id)
                              ? `${t("currentMaxBid")}: ${getMaxBid(show.id, item.id)?.toFixed(0)} EUR`
                              : t("setMaxBid")}
                          </Text>
                        </Pressable>
                        {getMaxBid(show.id, item.id) ? (
                          <Pressable
                            onPress={async () => {
                              try {
                                await clearMaxBid(show.id, item.id);
                              } catch {
                                Alert.alert(t("authFailed"), t("maxBidSyncFailedBody"));
                              }
                            }}
                          >
                            <Text style={[styles.maxBidClearText, { color: colors.primary }]}>{t("removeMaxBid")}</Text>
                          </Pressable>
                        ) : null}
                      </View>
                    ) : (
                      <View style={styles.queuePricePill}>
                        <Text style={styles.queuePriceText}>{item.priceLabel}</Text>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            </View>

            {streamIsLive ? (
              <View style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={[styles.sectionEyebrow, { color: colors.primary }]}>{t("liveChat")}</Text>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("liveRoomChatTitle")}</Text>
                </View>
              </View>

              <View style={styles.chatList}>
                {roomMessages.map((message) => (
                  <View
                    key={message.id}
                    style={[
                      styles.chatBubble,
                      message.kind === "system"
                        ? styles.chatSystem
                        : message.kind === "seller"
                          ? styles.chatSeller
                          : styles.chatBuyer
                    ]}
                  >
                    <Text style={[styles.chatAuthor, { color: colors.text }]}>
                      {message.author} · {message.createdAt}
                    </Text>
                    <Text style={[styles.chatText, { color: colors.text }]}>{message.text}</Text>
                  </View>
                ))}
              </View>
              </View>
            ) : null}
          </ScrollView>
        </View>

        {streamIsLive ? (
          <View style={[styles.chatComposerDock, { borderTopColor: colors.border }]}>
            <View style={styles.chatComposer}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder={t("typeMessage")}
                placeholderTextColor={colors.mutedText}
                style={[styles.chatInput, { color: colors.text }]}
              />
              <Pressable
                style={[styles.chatSendButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  sendChatMessage(show.id, chatInput);
                  setChatInput("");
                }}
              >
                <Text style={styles.chatSendButtonText}>{t("sendMessage")}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <Modal visible={fullScreenVisible && streamIsLive} animationType="fade" onRequestClose={handleExitFullScreen}>
        {fullScreenVisible ? (
          <View style={styles.fullScreenModal}>
            <View style={styles.fullScreenStage}>
              <View style={[styles.stageOverlayShell, styles.fullScreenStageShell]}>
                {viewerCredentialsReady ? (
                  <LiveKitStage
                    key={`${show.id}-${viewerToken}-fullscreen`}
                    role="viewer"
                    serverUrl={serverUrl}
                    token={viewerToken}
                    title={t("viewerBroadcast")}
                    subtitle={show.title}
                    connectLabel={t("connectBroadcast")}
                    disconnectLabel={t("disconnectBroadcast")}
                    emptyTitle={t("viewerTokenMissingTitle")}
                    emptyBody={t("viewerTokenMissingBody")}
                    devBuildTitle={t("streamingDevBuildTitle")}
                    devBuildBody={t("streamingDevBuildBody")}
                    variant="immersive"
                    videoHeight={windowHeight}
                    autoConnect
                    hideControls
                    audioMuted={audioMuted}
                    fullBleed
                  />
                ) : (
                  <View style={[styles.fullScreenLoadingStage, { height: windowHeight }]}>
                    <Text style={styles.fullScreenLoadingTitle}>{t("pleaseWait")}</Text>
                    <Text style={styles.fullScreenLoadingBody}>Connecting stream...</Text>
                  </View>
                )}
                <View pointerEvents="box-none" style={styles.stageOverlayAbsolute}>
                  {renderViewerOverlay(true)}
                </View>
              </View>
            </View>
            <View style={[styles.fullScreenDock, { paddingBottom: Math.max(insets.bottom, 10) + 10 }]}>
              <View style={styles.fullScreenComposer}>
                <TextInput
                  value={chatInput}
                  onChangeText={setChatInput}
                  placeholder={t("typeMessage")}
                  placeholderTextColor={colors.mutedText}
                  style={[
                    styles.chatInput,
                    styles.fullScreenChatInput,
                    compactFullScreen ? styles.fullScreenChatInputCompact : null,
                    { color: colors.text }
                  ]}
                />
                <Pressable
                  style={[
                    styles.chatSendButton,
                    styles.fullScreenSendButton,
                    compactFullScreen ? styles.fullScreenSendButtonCompact : null,
                    { backgroundColor: colors.primary }
                  ]}
                  onPress={() => {
                    sendChatMessage(show.id, chatInput);
                    setChatInput("");
                  }}
                >
                  <Text style={styles.chatSendButtonText}>{t("sendMessage")}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>

      <Modal visible={showMaxBidModal} transparent animationType="fade" onRequestClose={() => setShowMaxBidModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { borderColor: colors.border }]}>
            <Text style={styles.modalTitle}>{t("maxBid")}</Text>
            <Text style={styles.modalBody}>{selectedMaxBidItem?.title ?? show.title}</Text>
            <TextInput
              value={maxBidInput}
              onChangeText={setMaxBidInput}
              placeholder={t("maxBidPlaceholder")}
              placeholderTextColor={colors.mutedText}
              keyboardType="decimal-pad"
              style={[styles.bidInput, { color: colors.text }]}
            />
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalSecondaryButton, { borderColor: colors.border }]} onPress={() => setShowMaxBidModal(false)}>
                <Text style={styles.modalSecondaryText}>{t("cancel")}</Text>
              </Pressable>
              <Pressable style={[styles.modalPrimaryButton, { backgroundColor: colors.primary }]} onPress={handleSaveMaxBid}>
                <Text style={styles.modalPrimaryText}>{savedMaxBid ? t("updateMaxBid") : t("setMaxBid")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <TransientNotice message={winnerNotice} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  screen: {
    backgroundColor: "#070511"
  },
  viewerHero: {
    gap: 10
  },
  stageOverlayShell: {
    position: "relative"
  },
  stageOverlayAbsolute: {
    ...StyleSheet.absoluteFillObject
  },
  flex: {
    flex: 1
  },
  middleContent: {
    flex: 1
  },
  content: {
    padding: 16,
    paddingBottom: 170,
    gap: 12
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  stageShell: {
    borderRadius: 34,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(120,100,255,0.2)",
    shadowColor: "#18DEFF",
    shadowOpacity: 0.22,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 12
  },
  stageShade: {
    minHeight: 340,
    padding: 16,
    justifyContent: "space-between"
  },
  stageTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start"
  },
  badgeRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(8,10,20,0.68)"
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#FF4B8C"
  },
  liveBadgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1
  },
  secondaryBadge: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(8,10,20,0.42)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  secondaryBadgeText: {
    color: "#E8F8FF",
    fontSize: 12,
    fontWeight: "700"
  },
  stageCenter: {
    minHeight: 150,
    justifyContent: "center",
    position: "relative"
  },
  glowLarge: {
    position: "absolute",
    top: -10,
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 999,
    backgroundColor: "rgba(25,214,255,0.18)"
  },
  glowSmall: {
    position: "absolute",
    bottom: 0,
    left: -30,
    width: 160,
    height: 160,
    borderRadius: 999,
    backgroundColor: "rgba(188,98,255,0.20)"
  },
  centerCard: {
    borderRadius: 30,
    padding: 16,
    backgroundColor: "rgba(8,10,20,0.34)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    gap: 6,
    alignSelf: "flex-start",
    maxWidth: "78%"
  },
  centerCardEyebrow: {
    color: "#8DF5FF",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.2
  },
  centerCardTitle: {
    color: "#FFFFFF",
    fontSize: 24,
    lineHeight: 26,
    fontWeight: "900"
  },
  centerCardMeta: {
    color: "#D8E5FF",
    fontSize: 14,
    fontWeight: "600"
  },
  centerCardBody: {
    color: "#F2F6FF",
    fontSize: 13,
    lineHeight: 18
  },
  stageBottom: {
    gap: 6
  },
  pulseRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  pulseChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#ECFCFF"
  },
  pulseChipMuted: {
    backgroundColor: "rgba(255,255,255,0.12)"
  },
  pulseChipText: {
    color: "#11122C",
    fontSize: 12,
    fontWeight: "800"
  },
  pulseChipTextMuted: {
    color: "#F5F8FF",
    fontSize: 12,
    fontWeight: "800"
  },
  sectionCard: {
    borderRadius: 28,
    padding: 16,
    backgroundColor: "#151028",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    gap: 10
  },
  readinessBanner: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 12,
    backgroundColor: "rgba(30,216,255,0.08)",
    gap: 4
  },
  readinessBannerTitle: {
    fontSize: 14,
    fontWeight: "800"
  },
  readinessBannerBody: {
    fontSize: 12,
    lineHeight: 18
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.2
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 20,
    fontWeight: "900",
    marginTop: 4
  },
  backendChip: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  backendChipText: {
    color: "#C9D6F5",
    fontSize: 11,
    fontWeight: "700"
  },
  mergedBidPanel: {
    borderRadius: 22,
    padding: 12,
    backgroundColor: "#21163A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
    gap: 8
  },
  mergedBidTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  quickBidCopy: {
    flex: 1,
    gap: 4
  },
  panelLabel: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  quickBidValue: {
    fontSize: 22,
    fontWeight: "900"
  },
  quickBidSubline: {
    fontSize: 13,
    fontWeight: "600",
    marginTop: 2
  },
  quickBidInlineButton: {
    minWidth: 112,
    minHeight: 42,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  quickBidInlineButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  customBidRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  bidInput: {
    minHeight: 44,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    fontSize: 15
  },
  customBidInputCompact: {
    flex: 1
  },
  viewerTokenInput: {
    minHeight: 96,
    textAlignVertical: "top"
  },
  fullScreenButton: {
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8
  },
  fullScreenButtonTop: {
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: "rgba(13,16,31,0.92)"
  },
  fullScreenButtonText: {
    fontSize: 14,
    fontWeight: "800"
  },
  customBidButtonCompact: {
    minHeight: 42,
    minWidth: 122,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  customBidButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  infoCompactRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  infoPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.05)"
  },
  infoPillText: {
    fontSize: 12,
    fontWeight: "700"
  },
  settleButton: {
    minHeight: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    marginTop: 2
  },
  settleButtonText: {
    fontSize: 13,
    fontWeight: "800"
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20
  },
  queueList: {
    gap: 10
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 20,
    padding: 12,
    backgroundColor: "#21163A"
  },
  queueIndex: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(30,216,255,0.14)"
  },
  queueIndexText: {
    color: "#9CF6FF",
    fontWeight: "900"
  },
  queueCopy: {
    flex: 1,
    gap: 4
  },
  queueTitle: {
    fontSize: 15,
    fontWeight: "800"
  },
  queueMeta: {
    fontSize: 13
  },
  queuePricePill: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.07)"
  },
  queuePriceText: {
    color: "#F4F8FF",
    fontSize: 12,
    fontWeight: "800"
  },
  scheduledReminderButton: {
    alignSelf: "flex-start",
    minHeight: 42,
    borderRadius: 999,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  scheduledReminderButtonActive: {
    backgroundColor: "rgba(30,216,255,0.12)",
    borderColor: "rgba(141,245,255,0.32)"
  },
  scheduledReminderButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  queueActionColumn: {
    alignItems: "flex-end",
    gap: 8
  },
  queueMaxBidButton: {
    minHeight: 40,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)"
  },
  queueMaxBidButtonText: {
    fontSize: 13,
    fontWeight: "800"
  },
  maxBidRow: {
    marginTop: 8,
    gap: 8
  },
  maxBidButton: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 16,
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.03)"
  },
  maxBidButtonText: {
    fontSize: 15,
    fontWeight: "800"
  },
  maxBidClearText: {
    fontSize: 13,
    fontWeight: "700",
    alignSelf: "flex-start"
  },
  chatComposerDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 16 : 12,
    backgroundColor: "#070511",
    borderTopWidth: 1
  },
  chatList: {
    gap: 10
  },
  chatBubble: {
    borderRadius: 18,
    padding: 12,
    gap: 4,
    borderWidth: 1
  },
  chatSystem: {
    backgroundColor: "#21163A",
    borderColor: "rgba(255,255,255,0.06)"
  },
  chatSeller: {
    backgroundColor: "rgba(24,222,255,0.10)",
    borderColor: "rgba(24,222,255,0.16)"
  },
  chatBuyer: {
    backgroundColor: "rgba(188,98,255,0.12)",
    borderColor: "rgba(188,98,255,0.18)"
  },
  chatAuthor: {
    fontSize: 12,
    fontWeight: "800"
  },
  chatText: {
    fontSize: 14,
    lineHeight: 20
  },
  chatComposer: {
    gap: 8,
    paddingTop: 0
  },
  chatInput: {
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 14,
    backgroundColor: "#21163A",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.07)",
    fontSize: 15
  },
  chatSendButton: {
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  chatSendButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800"
  },
  fullScreenModal: {
    flex: 1,
    backgroundColor: "#03040A",
    paddingTop: 0,
    paddingHorizontal: 0,
    paddingBottom: 0
  },
  fullScreenStage: {
    ...StyleSheet.absoluteFillObject
  },
  fullScreenStageShell: {
    flex: 1,
    backgroundColor: "#000000"
  },
  fullScreenLoadingStage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000",
    gap: 10
  },
  fullScreenLoadingTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900"
  },
  fullScreenLoadingBody: {
    color: "#D7E6FF",
    fontSize: 14,
    fontWeight: "600"
  },
  fullScreenDock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 12,
    paddingTop: 6,
    backgroundColor: "rgba(3,4,10,0.18)",
    gap: 8
  },
  fullScreenMaxBidButton: {
    minHeight: 44,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)"
  },
  fullScreenMaxBidText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  fullScreenComposer: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    paddingHorizontal: 2
  },
  fullScreenChatInput: {
    flex: 1,
    minHeight: 46,
    backgroundColor: "rgba(19,16,40,0.94)"
  },
  fullScreenChatInputCompact: {
    minHeight: 42,
    borderRadius: 16
  },
  fullScreenSendButton: {
    minWidth: 112,
    paddingHorizontal: 16
  },
  fullScreenSendButtonCompact: {
    minWidth: 100,
    minHeight: 42,
    paddingHorizontal: 12
  },
  overlayInfoTextUrgent: {
    color: "#FF7A7A",
    fontSize: 15,
    fontWeight: "900"
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(4,4,12,0.76)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    padding: 20,
    backgroundColor: "#140E24",
    borderWidth: 1,
    gap: 14
  },
  modalTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900"
  },
  modalBody: {
    color: "#C7D5F6",
    fontSize: 15,
    lineHeight: 22
  },
  modalActions: {
    flexDirection: "row",
    gap: 10
  },
  modalSecondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.02)"
  },
  modalSecondaryText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800"
  },
  modalPrimaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  modalPrimaryText: {
    color: "#07101F",
    fontSize: 15,
    fontWeight: "900"
  },
  streamOverlay: {
    flex: 1,
    justifyContent: "space-between",
    padding: 14
  },
  streamOverlayFull: {
    paddingHorizontal: 14
  },
  fullScreenFeedTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10
  },
  fullScreenTopBadges: {
    alignItems: "flex-end",
    gap: 8
  },
  fullScreenFeedBottom: {
    justifyContent: "flex-end",
    gap: 10
  },
  streamOverlayTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },
  overlayCreatorPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: "62%"
  },
  overlayCreatorPillCompact: {
    gap: 6,
    maxWidth: "44%"
  },
  overlayCreatorAvatar: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.94)"
  },
  overlayCreatorAvatarCompact: {
    width: 34,
    height: 34
  },
  overlayCreatorAvatarText: {
    color: "#11122C",
    fontSize: 22,
    fontWeight: "900"
  },
  overlayCreatorCopy: {
    gap: 2,
    flexShrink: 1
  },
  overlayCreatorName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900"
  },
  overlayCreatorNameCompact: {
    fontSize: 13
  },
  overlayCreatorRating: {
    color: "#E8F8FF",
    fontSize: 11,
    fontWeight: "800"
  },
  overlayCreatorRatingCompact: {
    fontSize: 10
  },
  overlayLivePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(6,8,18,0.76)"
  },
  overlayLiveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#FF4B8C"
  },
  overlayLiveText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1
  },
  overlayInfoCluster: {
    alignItems: "flex-end",
    gap: 8
  },
  overlayInfoClusterCompact: {
    gap: 4
  },
  overlayCloseButton: {
    width: 54,
    height: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(6,8,18,0.7)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)"
  },
  overlayCloseButtonCompact: {
    width: 42,
    height: 42
  },
  overlayInfoPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(6,8,18,0.62)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  overlayInfoPillCompact: {
    paddingHorizontal: 7,
    paddingVertical: 5
  },
  overlayLivePillCompact: {
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  overlayInfoText: {
    color: "#F5FBFF",
    fontSize: 11,
    fontWeight: "800"
  },
  streamOverlayBottom: {
    justifyContent: "flex-end",
    gap: 12
  },
  streamOverlayBottomCompact: {
    gap: 6
  },
  overlayBottomContentFull: {
    alignItems: "flex-end",
    gap: 10
  },
  overlayBottomContentCompact: {
    gap: 6
  },
  overlayBottomContent: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12
  },
  overlayShowCopy: {
    flex: 1,
    gap: 6,
    paddingRight: 8
  },
  overlayShowCopyFull: {
    maxWidth: "72%",
    alignSelf: "flex-start"
  },
  overlayShowTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    lineHeight: 28,
    fontWeight: "900"
  },
  overlayShowTitleFull: {
    fontSize: 24,
    lineHeight: 26
  },
  overlayShowTitleCompact: {
    fontSize: 17,
    lineHeight: 19
  },
  overlayShowMeta: {
    color: "#E8F8FF",
    fontSize: 14,
    fontWeight: "700"
  },
  overlayShowMetaFull: {
    fontSize: 15
  },
  overlayShowMetaCompact: {
    fontSize: 11
  },
  overlayShowDescription: {
    color: "#F2F6FF",
    fontSize: 13,
    lineHeight: 18
  },
  overlayShowDescriptionFull: {
    fontSize: 13,
    lineHeight: 18
  },
  overlayActionsRail: {
    width: 74,
    gap: 12,
    alignItems: "center"
  },
  overlayActionsRailFull: {
    position: "absolute",
    right: 0,
    bottom: 8
  },
  overlayActionsRailCompact: {
    width: 52,
    gap: 6,
    bottom: 0
  },
  actionRailItem: {
    alignItems: "center",
    gap: 6
  },
  actionRailIcon: {
    width: 52,
    height: 52,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(6,8,18,0.68)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)"
  },
  actionRailIconCompact: {
    width: 40,
    height: 40
  },
  actionRailLabel: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800"
  },
  actionRailLabelCompact: {
    fontSize: 10
  },
  winnerOverlayBubble: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -58,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "rgba(24, 18, 44, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(255,244,176,0.3)"
  },
  winnerOverlayBubbleFull: {
    top: -70,
    paddingVertical: 14
  },
  winnerOverlayText: {
    flex: 1,
    color: "#FFF8D8",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800"
  },
  overlayBidBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  overlayBidBarFull: {
    marginTop: 4
  },
  overlayBidBarCompact: {
    gap: 6
  },
  overlayBidInfo: {
    flex: 1,
    borderRadius: 18,
    padding: 12,
    backgroundColor: "rgba(6,8,18,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    gap: 3
  },
  overlayBidInfoCompact: {
    padding: 8
  },
  overlayBidLotTitle: {
    color: "#FFFFFF",
    fontSize: 27,
    lineHeight: 29,
    fontWeight: "900"
  },
  overlayBidLotTitleFull: {
    fontSize: 20,
    lineHeight: 22
  },
  overlayBidLotTitleCompact: {
    fontSize: 14,
    lineHeight: 16
  },
  overlayBidActions: {
    width: 148,
    gap: 10,
    alignItems: "stretch"
  },
  overlayBidActionsCompact: {
    width: 104,
    gap: 6
  },
  overlayQuickBidButton: {
    minHeight: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12
  },
  overlayQuickBidText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900"
  },
  overlayQuickBidButtonCompact: {
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 8
  },
  overlayQuickBidTextCompact: {
    fontSize: 12
  },
  overlayNextBidPill: {
    minHeight: 54,
    borderRadius: 999,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(234,251,255,0.96)"
  },
  overlayNextBidText: {
    color: "#11122C",
    fontSize: 22,
    fontWeight: "900"
  },
  overlayNextBidPillFull: {
    minHeight: 58,
    borderRadius: 20,
    paddingHorizontal: 16
  },
  overlayNextBidPillCompact: {
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 8
  },
  overlayNextBidTextFull: {
    fontSize: 18
  },
  overlayNextBidTextCompact: {
    fontSize: 11
  },
  overlayMaxBidButton: {
    minHeight: 48,
    borderRadius: 18,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(6,8,18,0.78)",
    borderWidth: 1
  },
  overlayMaxBidText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  overlayMaxBidTextFull: {
    fontSize: 14
  },
  overlayMaxBidButtonCompact: {
    minHeight: 44,
    borderRadius: 14
  },
  overlayMaxBidTextCompact: {
    fontSize: 11
  },
  auctionOverlayCard: {
    flex: 1,
    maxWidth: "56%",
    borderRadius: 18,
    padding: 12,
    backgroundColor: "rgba(6,8,18,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    gap: 4
  },
  auctionOverlayCardFull: {
    maxWidth: "48%",
    padding: 16
  },
  auctionOverlayEyebrow: {
    color: "#91F6FF",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.3
  },
  auctionOverlayValue: {
    color: "#FFFFFF",
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "900"
  },
  auctionOverlayValueFull: {
    fontSize: 28,
    lineHeight: 32
  },
  auctionOverlayValueCompact: {
    fontSize: 16,
    lineHeight: 18
  },
  auctionOverlayMeta: {
    color: "#D7E6FF",
    fontSize: 12,
    fontWeight: "700"
  },
  auctionOverlayMetaCompact: {
    fontSize: 10
  },
  chatOverlayRail: {
    width: 168
  },
  chatOverlayRailFull: {
    width: 220
  },
  chatOverlayBubble: {
    borderRadius: 16
  },
  chatOverlayAuthor: {
    color: "#91F6FF"
  },
  chatOverlayText: {
    color: "#FFFFFF"
  }
});
