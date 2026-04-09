import React, { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";

import { LiveKitStage } from "../components/LiveKitStage";
import { SellerGate } from "../components/SellerGate";
import { Screen } from "../components/Screen";
import { TransientNotice } from "../components/TransientNotice";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

function parseMoney(label: string) {
  const amount = Number.parseFloat(label.replace(/[^\d.,]/g, "").replace(",", "."));
  return Number.isFinite(amount) ? amount : 0;
}

export const StreamScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {
    closeAuctionAndSettleWinner,
    endStream,
    generateStreamingCredentials,
    markShowLive,
    refreshShow,
    startStream,
    startNextAuction,
    orders,
    sellerReadiness,
    setManagedShow,
    shows,
    t,
    managedShowId
  } = useApp();
  const [serverUrl, setServerUrl] = useState("");
  const [hostToken, setHostToken] = useState("");
  const [startingShowId, setStartingShowId] = useState<string | undefined>(undefined);
  const [optimisticShow, setOptimisticShow] = useState<typeof shows[number] | undefined>(undefined);
  const [winnerNotice, setWinnerNotice] = useState("");
  const [lastWinnerKey, setLastWinnerKey] = useState("");
  const [winnerModalVisible, setWinnerModalVisible] = useState(false);
  const [timeLeftLabel, setTimeLeftLabel] = useState("--:--");
  const [timeRunningOut, setTimeRunningOut] = useState(false);

  const relevantShows = shows.filter((show) => show.status !== "cancelled");
  const managedShow = managedShowId ? relevantShows.find((item) => item.id === managedShowId) : undefined;
  const managedLiveShow =
    managedShow && (managedShow.status === "live" || managedShow.auctionStatus === "live") ? managedShow : undefined;
  const anyLiveShow = relevantShows.find((item) => item.status === "live" || item.auctionStatus === "live");
  const pendingShow = startingShowId ? relevantShows.find((item) => item.id === startingShowId) : undefined;
  const nextScheduledShow = (managedShow && managedShow.status === "scheduled" ? [managedShow] : relevantShows)
    .filter((item) => item.status === "scheduled")
    .sort((left, right) => {
      const leftTime = new Date(left.startsAt).getTime();
      const rightTime = new Date(right.startsAt).getTime();

      if (!Number.isFinite(leftTime) || !Number.isFinite(rightTime)) {
        return left.title.localeCompare(right.title);
      }

      return leftTime - rightTime;
    })[0];
  const show = managedLiveShow ?? anyLiveShow ?? pendingShow ?? optimisticShow;

  useEffect(() => {
    if (!show) {
      return;
    }

    let cancelled = false;

    generateStreamingCredentials(show.id)
      .then((credentials) => {
        if (cancelled) {
          return;
        }

        setServerUrl(credentials.serverUrl);
        setHostToken(credentials.hostToken);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [show?.id]);

  useEffect(() => {
    if (!show?.id) {
      return;
    }

    refreshShow(show.id).catch(() => undefined);
    const timer = setInterval(() => {
      refreshShow(show.id).catch(() => undefined);
    }, 1000);

    return () => clearInterval(timer);
  }, [refreshShow, show?.id]);

  useEffect(() => {
    if (!startingShowId) {
      return;
    }

    const started = relevantShows.find(
      (item) => item.id === startingShowId && (item.status === "live" || item.auctionStatus === "live")
    );

    if (started) {
      setStartingShowId(undefined);
      setOptimisticShow(undefined);
    }
  }, [relevantShows, startingShowId]);

  const activeItem = show?.items.find((item) => item.id === show.activeItemId);
  const currentAuctionValue = show?.currentBid ?? 0;
  const nextBidValue = currentAuctionValue + (show?.minIncrement ?? 1);
  const leadingBidderLabel = show?.highestBidder ?? t("noBidsYet");
  const fallbackStreamRevenue = useMemo(() => {
    if (!show) {
      return 0;
    }

    return orders
      .filter((order) => order.showTitle === show.title)
      .reduce((sum, order) => sum + parseMoney(order.totalLabel), 0);
  }, [orders, show]);
  const streamRevenue = show?.grossRevenue ?? fallbackStreamRevenue;
  const streamNetRevenue = show?.netRevenue ?? Number((streamRevenue * 0.92).toFixed(2));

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

  useEffect(() => {
    if (!show?.recentWinner) {
      return;
    }

    const winnerKey = `${show.id}:${show.recentWinner.itemId}:${show.recentWinner.winnerName}:${show.recentWinner.amount}`;
    if (winnerKey === lastWinnerKey) {
      return;
    }

    setLastWinnerKey(winnerKey);
    setWinnerNotice(
      `${show.recentWinner.itemTitle} won by ${show.recentWinner.winnerName} for ${show.recentWinner.amount.toFixed(2)} EUR`
    );
    setWinnerModalVisible(true);
    const timeout = setTimeout(() => setWinnerNotice(""), 5000);
    return () => clearTimeout(timeout);
  }, [lastWinnerKey, show]);

  if (!sellerReadiness.ready) {
    return (
      <Screen>
        <SellerGate
          eyebrow={t("stream")}
          title={t("sellerGateTitle")}
          body={t("sellerGateStreamBody")}
          cardTitle={t("sellerReadiness")}
          cardBody={t("sellerGateHelp")}
          ctaLabel={t("becomeSeller")}
          onPress={() => navigation.navigate("SellerReadiness")}
        />
      </Screen>
    );
  }

  if (!show) {
    if (nextScheduledShow) {
      return (
        <Screen>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <LinearGradient colors={["#12091D", "#4C1E88", "#14C9FF"]} style={styles.hero}>
              <Text style={styles.heroEyebrow}>{t("stream")}</Text>
              <Text style={styles.heroTitle}>{nextScheduledShow.title}</Text>
              <Text style={styles.heroSubtitle}>
                {t("scheduled")} · {nextScheduledShow.startsAt}
              </Text>
            </LinearGradient>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.cardEyebrow, { color: colors.primary }]}>{t("upNextStreamTitle")}</Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("upNextStreamReady")}</Text>
              <Text style={[styles.helper, { color: colors.mutedText }]}>{t("upNextStreamBody")}</Text>
              <View style={styles.metricsRow}>
                <MetricCard label={t("itemsQueued")} value={`${nextScheduledShow.items.length}`} />
                <MetricCard label={t("scheduled")} value={nextScheduledShow.startsAt} />
              </View>
              <Pressable
                style={[styles.actionButton, { backgroundColor: colors.primary }]}
                onPress={async () => {
                  setManagedShow(nextScheduledShow.id);
                  setOptimisticShow({
                    ...nextScheduledShow,
                    status: "live",
                    auctionStatus: "scheduled"
                  });
                  setStartingShowId(nextScheduledShow.id);
                  try {
                    await startStream(nextScheduledShow.id);
                  } catch {
                    setStartingShowId(undefined);
                    setOptimisticShow(undefined);
                    Alert.alert(t("streamSyncFailedTitle"), t("streamSyncFailedBody"));
                  }
                }}
              >
                <Text style={styles.actionButtonText}>
                  {startingShowId === nextScheduledShow.id ? t("pleaseWait") : t("startStream")}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Screen>
      );
    }

    return (
      <Screen>
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>{t("noLiveStreamTitle")}</Text>
          <Text style={[styles.emptyBody, { color: colors.mutedText }]}>{t("noScheduledStreamBody")}</Text>
          <Pressable
            style={[styles.emptyButton, { backgroundColor: colors.primary }]}
            onPress={() => (navigation as any).navigate("Sell")}
          >
            <Text style={styles.emptyButtonText}>{t("planStream")}</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  const renderHostOverlay = () => (
    <View style={styles.streamOverlay}>
      <View style={styles.streamOverlayTop}>
        <View style={styles.livePill}>
          <View style={styles.liveDot} />
          <Text style={styles.livePillText}>{t("liveShort")}</Text>
        </View>
        <View style={styles.overlayRight}>
          <View style={styles.overlayInfoPill}>
            <Text style={styles.overlayInfoText}>
              {show.viewers} {t("viewers")}
            </Text>
          </View>
          {activeItem ? (
            <View style={styles.overlayInfoPill}>
              <Text style={styles.overlayInfoText}>
                {t("currentAuction")}: {(show.currentBid ?? 0).toFixed(2)} EUR
              </Text>
            </View>
          ) : null}
          {activeItem ? (
            <View style={styles.overlayInfoPill}>
              <Text style={styles.overlayInfoText}>
                {t("leadingBidder")}: {leadingBidderLabel}
              </Text>
            </View>
          ) : null}
          {activeItem ? (
            <View style={styles.overlayInfoPill}>
              <Text style={[styles.overlayInfoText, timeRunningOut ? styles.overlayInfoTextUrgent : null]}>
                {t("endsIn")} {timeLeftLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {activeItem ? (
        <View style={styles.streamOverlayBottom}>
          {winnerNotice ? (
            <View style={styles.winnerOverlayBubble}>
              <Text style={styles.winnerOverlayText}>{winnerNotice}</Text>
            </View>
          ) : null}
          <View style={styles.auctionOverlayCard}>
            <Text style={styles.auctionOverlayEyebrow}>{t("currentAuction")}</Text>
            <Text
              style={styles.auctionOverlayTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.68}
            >
              {activeItem.title}
            </Text>
            <Text style={styles.auctionOverlayMeta}>
              {t("queueOrderLabel")} #{activeItem.queuePosition ?? 1}
            </Text>
            <Text style={styles.auctionOverlayMeta}>
              {t("leadingBidder")}: {leadingBidderLabel}
            </Text>
            <Text style={[styles.auctionOverlayMeta, timeRunningOut ? styles.overlayInfoTextUrgent : null]}>
              {t("endsIn")} {timeLeftLabel}
            </Text>
          </View>

          <View style={styles.hostAuctionRail}>
            <View style={styles.hostAuctionPriceBadge}>
              <Text style={styles.hostAuctionPriceText}>{(show.currentBid ?? 0).toFixed(2)} EUR</Text>
            </View>
            <View style={styles.hostAuctionPriceMetaBadge}>
              <Text style={styles.hostAuctionPriceMetaText}>
                {t("nextBid")}: {nextBidValue.toFixed(2)} EUR
              </Text>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#070D1F", "#123A86", "#14C9FF"]} style={styles.streamControlHero}>
          <View style={styles.streamControlHeader}>
            <View>
              <Text style={styles.heroEyebrow}>{t("stream")}</Text>
              <Text style={styles.streamControlTitle}>{show.title}</Text>
              <Text style={styles.streamControlMeta}>
                {show.viewers} {t("viewers")} · {show.startsAt}
              </Text>
            </View>
            <View style={styles.streamControlActions}>
              <Pressable
                style={[styles.endStreamButton, { borderColor: "rgba(255,255,255,0.18)" }]}
                onPress={() =>
                  Alert.alert(t("endStreamTitle"), t("endStreamBody"), [
                    { text: t("cancel") },
                    {
                      text: t("endStreamAction"),
                      style: "destructive",
                      onPress: async () => {
                        await endStream(show.id);
                      }
                    }
                  ])
                }
              >
                <Text style={styles.endStreamButtonText}>{t("endStreamAction")}</Text>
              </Pressable>
            </View>
          </View>
        </LinearGradient>

        <View style={[styles.stageShell, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <LiveKitStage
            role="host"
            serverUrl={serverUrl}
            token={hostToken}
            title={t("hostBroadcast")}
            subtitle={show.title}
            connectLabel={t("connectBroadcast")}
            disconnectLabel={t("disconnectBroadcast")}
            switchCameraLabel={t("switchCamera")}
            emptyTitle={t("hostTokenMissingTitle")}
            emptyBody={t("hostTokenMissingBody")}
            devBuildTitle={t("streamingDevBuildTitle")}
            devBuildBody={t("streamingDevBuildBody")}
            variant="immersive"
            videoHeight={470}
            overlay={renderHostOverlay()}
            onBeforeConnect={async () => {
              await startStream(show.id);
              markShowLive(show.id);
            }}
          />
        </View>

        <View style={styles.metricsRow}>
          <MetricCard label={t("currentAuctionValue")} value={`${currentAuctionValue.toFixed(2)} EUR`} />
          <MetricCard label={t("grossRevenue")} value={`${streamRevenue.toFixed(2)} EUR`} />
          <MetricCard label={t("netRevenue")} value={`${streamNetRevenue.toFixed(2)} EUR`} />
          <MetricCard label={t("viewers")} value={`${show.viewers}`} />
        </View>

        <View style={[styles.auctionDesk, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {activeItem ? (
            <>
              <View style={styles.auctionDeskTop}>
                <Text style={[styles.cardEyebrow, { color: colors.primary }]}>{t("currentAuction")}</Text>
                <View style={styles.liveAuctionBadge}>
                  <Text style={styles.liveAuctionBadgeText}>{t("liveShort")}</Text>
                </View>
              </View>
              <Text style={styles.auctionDeskPrice}>{currentAuctionValue.toFixed(2)} EUR</Text>
              <Text style={[styles.auctionDeskTitle, { color: colors.text }]}>{activeItem.title}</Text>
              <Text style={[styles.auctionDeskMeta, { color: colors.mutedText }]}>
                {t("queueOrderLabel")} #{activeItem.queuePosition ?? 1} · {t("nextBid")}: {nextBidValue.toFixed(2)} EUR
              </Text>
              <Text style={[styles.auctionDeskMeta, { color: colors.mutedText }]}>
                {t("leadingBidder")}: {leadingBidderLabel}
              </Text>
              <Text style={[styles.auctionDeskMeta, { color: colors.mutedText }]}>
                {t("endsIn")} {timeLeftLabel}
              </Text>
            </>
          ) : (
            <>
              <Text style={[styles.cardEyebrow, { color: colors.primary }]}>{t("currentAuction")}</Text>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("queueItemsNext")}</Text>
              <Text style={[styles.helper, { color: colors.mutedText }]}>
                Click Next auction to load the first lot into the stream.
              </Text>
            </>
          )}

          <View style={styles.streamActionRail}>
            <Pressable style={[styles.actionButton, { backgroundColor: colors.primary }]} onPress={() => startNextAuction(show.id)}>
              <Text style={styles.actionButtonText}>{t("startNextAuction")}</Text>
            </Pressable>
            {activeItem ? (
              <Pressable
                style={[styles.actionButton, { backgroundColor: colors.warning }]}
                onPress={() => closeAuctionAndSettleWinner(show.id)}
              >
                <Text style={styles.actionButtonText}>{t("endCurrentAuction")}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View style={[styles.lineupShell, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardEyebrow, { color: colors.primary }]}>{t("streamLineup")}</Text>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("itemsQueued")}</Text>
          {show.items
            .slice()
            .sort((left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0))
            .map((item) => (
              <View key={item.id} style={[styles.queueRow, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}>
                <View style={[styles.queueIndex, { backgroundColor: colors.primary }]}>
                  <Text style={styles.queueIndexText}>{item.queuePosition ?? "-"}</Text>
                </View>
                <View style={styles.queueCopy}>
                  <Text style={[styles.queueTitle, { color: colors.text }]}>{item.title}</Text>
                  <Text style={[styles.queueMeta, { color: colors.mutedText }]}>
                    {item.lotStatus ?? "queued"} · {item.mode === "buy_now" ? t("buyNow") : t("currentAuction")}
                  </Text>
                </View>
              </View>
            ))}
        </View>

      </ScrollView>
      <Modal visible={winnerModalVisible} transparent animationType="fade" onRequestClose={() => setWinnerModalVisible(false)}>
        <View style={styles.winnerModalBackdrop}>
          <View style={styles.winnerModalCard}>
            <Text style={styles.winnerModalTitle}>{t("sellerWinnerReady")}</Text>
            <Text style={styles.winnerModalBody}>{winnerNotice || t("sellerWinnerBody")}</Text>
            <Pressable
              style={styles.winnerModalButton}
              onPress={() => {
                setWinnerModalVisible(false);
                startNextAuction(show.id).catch(() => undefined);
              }}
            >
              <Text style={styles.winnerModalButtonText}>{t("confirmNextAuction")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <TransientNotice message={winnerNotice} />
    </Screen>
  );
};

const MetricCard = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.metricCard}>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 120
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "900"
  },
  emptyBody: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center"
  },
  emptyButton: {
    minHeight: 50,
    minWidth: 150,
    borderRadius: 18,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center"
  },
  emptyButtonText: {
    color: "#07101F",
    fontWeight: "900"
  },
  hero: {
    borderRadius: 28,
    padding: 20,
    gap: 14
  },
  streamControlHero: {
    borderRadius: 28,
    padding: 20,
    gap: 14
  },
  streamControlHeader: {
    flexDirection: "column",
    gap: 12
  },
  streamControlCopy: {
    flex: 1
  },
  streamControlActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-start",
    gap: 10
  },
  heroEyebrow: {
    color: "#71FFF4",
    textTransform: "uppercase",
    letterSpacing: 1,
    fontSize: 12,
    fontWeight: "800"
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "#DCE6FF",
    fontSize: 14,
    marginTop: 6
  },
  streamControlTitle: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "900"
  },
  streamControlMeta: {
    color: "#DCE6FF",
    fontSize: 14,
    marginTop: 6
  },
  stageShell: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 12,
    overflow: "hidden"
  },
  pill: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 999
  },
  pillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "800"
  },
  endStreamButton: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    backgroundColor: "rgba(255,106,154,0.18)"
  },
  endStreamButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  metricsRow: {
    flexDirection: "row",
    gap: 12
  },
  metricCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    backgroundColor: "#151028",
    borderWidth: 1,
    borderColor: "#302057"
  },
  metricValue: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900"
  },
  metricLabel: {
    color: "#B5B0D6",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    marginTop: 4
  },
  winnerModalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 4, 12, 0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  winnerModalCard: {
    width: "100%",
    borderRadius: 24,
    backgroundColor: "#17112B",
    borderWidth: 1,
    borderColor: "#302057",
    padding: 18,
    gap: 12
  },
  winnerModalTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "900"
  },
  winnerModalBody: {
    color: "#DCE6FF",
    fontSize: 15,
    lineHeight: 22
  },
  winnerModalButton: {
    minHeight: 48,
    borderRadius: 18,
    backgroundColor: "#1ED8FF",
    alignItems: "center",
    justifyContent: "center"
  },
  winnerModalButtonText: {
    color: "#07101F",
    fontSize: 15,
    fontWeight: "900"
  },
  auctionDesk: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 10
  },
  auctionDeskTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12
  },
  liveAuctionEyebrow: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  liveAuctionBadge: {
    backgroundColor: "rgba(255, 90, 132, 0.18)",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  liveAuctionBadgeText: {
    color: "#FF9ABB",
    fontSize: 11,
    fontWeight: "900"
  },
  auctionDeskPrice: {
    color: "#FFFFFF",
    fontSize: 48,
    fontWeight: "900",
    lineHeight: 52
  },
  auctionDeskTitle: {
    fontSize: 24,
    fontWeight: "900"
  },
  auctionDeskMeta: {
    fontSize: 13,
    lineHeight: 19
  },
  streamActionRail: {
    flexDirection: "row",
    gap: 10,
    marginTop: 6
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 12
  },
  lineupShell: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 12
  },
  cardEyebrow: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "900"
  },
  helper: {
    fontSize: 13
  },
  actionRow: {
    flexDirection: "row",
    gap: 10
  },
  actionButton: {
    minHeight: 50,
    borderRadius: 18,
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  actionButtonText: {
    color: "#FFFFFF",
    fontWeight: "800"
  },
  queueRow: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center"
  },
  queueIndex: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center"
  },
  queueIndexText: {
    color: "#07101F",
    fontWeight: "900"
  },
  queueCopy: {
    flex: 1,
    gap: 4
  },
  queueTitle: {
    fontSize: 15,
    fontWeight: "700"
  },
  queueMeta: {
    fontSize: 13
  },
  streamOverlay: {
    flex: 1,
    justifyContent: "space-between",
    padding: 14
  },
  streamOverlayTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: "rgba(6,8,18,0.76)"
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#FF4B8C"
  },
  livePillText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1
  },
  overlayRight: {
    alignItems: "flex-end",
    gap: 8
  },
  overlayInfoPill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(6,8,18,0.62)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  overlayInfoText: {
    color: "#F5FBFF",
    fontSize: 11,
    fontWeight: "800"
  },
  overlayInfoTextUrgent: {
    color: "#FF6B6B"
  },
  streamOverlayBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    gap: 12
  },
  winnerOverlayBubble: {
    position: "absolute",
    left: 0,
    right: 0,
    top: -58,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: "rgba(24, 18, 44, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(255,244,176,0.3)"
  },
  winnerOverlayText: {
    color: "#FFF8D8",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "800"
  },
  auctionOverlayCard: {
    flex: 1,
    maxWidth: "58%",
    borderRadius: 18,
    padding: 12,
    backgroundColor: "rgba(6,8,18,0.82)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    gap: 4
  },
  auctionOverlayEyebrow: {
    color: "#91F6FF",
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 1.3
  },
  auctionOverlayTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 22
  },
  auctionOverlayMeta: {
    color: "#D7E6FF",
    fontSize: 12,
    fontWeight: "700"
  },
  hostAuctionRail: {
    width: 178,
    gap: 8,
    alignItems: "stretch"
  },
  hostAuctionPriceBadge: {
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: "rgba(6,8,18,0.76)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)"
  },
  hostAuctionPriceText: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    textAlign: "center"
  },
  hostAuctionPriceMetaBadge: {
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 9,
    backgroundColor: "rgba(6,8,18,0.68)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)"
  },
  hostAuctionPriceMetaText: {
    color: "#DDE9FF",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textAlign: "center"
  }
});
