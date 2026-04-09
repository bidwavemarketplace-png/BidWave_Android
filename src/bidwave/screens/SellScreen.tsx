import React, { useMemo, useRef, useState } from "react";
import {
  Animated,
  Alert,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";

import { SellerGate } from "../components/SellerGate";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

const DELETE_REVEAL_WIDTH = 92;

const SwipeableShowRow = ({
  show,
  colors,
  statusLabel,
  openLabel,
  itemsQueuedLabel,
  deleteHint,
  onOpen,
  onDelete
}: {
  show: { id: string; title: string; startsAt: string; items: Array<unknown>; status: string };
  colors: { text: string; mutedText: string; border: string; secondarySurface: string; primary: string };
  statusLabel: string;
  openLabel: string;
  itemsQueuedLabel: string;
  deleteHint: string;
  onOpen: () => void;
  onDelete: () => void;
}) => {
  const translateX = useRef(new Animated.Value(0)).current;
  const opened = useRef(false);
  const dragging = useRef(false);

  const snapTo = (toValue: number) => {
    Animated.spring(translateX, {
      toValue,
      useNativeDriver: true,
      stiffness: 240,
      damping: 26,
      mass: 0.8
    }).start(() => {
      opened.current = toValue !== 0;
      dragging.current = false;
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) =>
          Math.abs(gestureState.dx) > 14 && Math.abs(gestureState.dy) < 10,
        onPanResponderGrant: () => {
          dragging.current = true;
        },
        onPanResponderMove: (_event, gestureState) => {
          const baseOffset = opened.current ? -DELETE_REVEAL_WIDTH : 0;
          const nextX = Math.min(0, Math.max(-DELETE_REVEAL_WIDTH, baseOffset + gestureState.dx));
          translateX.setValue(nextX);
        },
        onPanResponderRelease: (_event, gestureState) => {
          const shouldOpen = gestureState.dx < -48 || gestureState.vx < -0.45;
          const shouldClose = gestureState.dx > 32 || gestureState.vx > 0.35;

          if (shouldOpen) {
            snapTo(-DELETE_REVEAL_WIDTH);
            return;
          }

          if (shouldClose) {
            snapTo(0);
            return;
          }

          snapTo(opened.current ? -DELETE_REVEAL_WIDTH : 0);
        },
        onPanResponderTerminate: () => {
          snapTo(opened.current ? -DELETE_REVEAL_WIDTH : 0);
        }
      }),
    [translateX]
  );

  return (
    <View style={styles.swipeShell}>
      <View style={styles.deleteRailWrap}>
        <View style={styles.deleteActionRail}>
          <Text style={styles.deleteHint}>{deleteHint}</Text>
          <Pressable
            style={styles.deleteCircle}
            onPress={() => {
              snapTo(0);
              onDelete();
            }}
          >
            <Text style={styles.deleteCircleText}>×</Text>
          </Pressable>
        </View>
      </View>
      <Animated.View
        style={[
          styles.swipeCard,
          {
            transform: [{ translateX }],
            backgroundColor: colors.secondarySurface,
            borderColor: colors.border
          }
        ]}
        {...panResponder.panHandlers}
      >
        <Pressable
          style={styles.showRowInner}
          onPress={() => {
            if (dragging.current) {
              return;
            }
            if (opened.current) {
              snapTo(0);
              return;
            }
            onOpen();
          }}
        >
          <View style={styles.showCopy}>
            <Text style={[styles.showTitle, { color: colors.text }]}>{show.title}</Text>
            <Text style={[styles.showMeta, { color: colors.mutedText }]}>
              {statusLabel} · {show.startsAt}
            </Text>
            <Text style={[styles.showMeta, { color: colors.mutedText }]}>
              {show.items.length} {itemsQueuedLabel.toLowerCase()}
            </Text>
          </View>
          <View style={[styles.pill, { backgroundColor: colors.primary }]}>
            <Text style={styles.pillText}>{openLabel}</Text>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
};

export const SellScreen = () => {
  const { colors } = useTheme();
  const { cancelShow, createShow, t, sellerReadiness, sellerSummary, shows, locale, setManagedShow } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [scheduledFor, setScheduledFor] = useState(new Date("2026-04-08T19:00:00"));
  const [submitting, setSubmitting] = useState(false);
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [pickerMode, setPickerMode] = useState<"date" | "time">("date");
  const [draftDate, setDraftDate] = useState(scheduledFor);

  const sellerShows = shows.filter(
    (show) =>
      show.sellerName === sellerSummary.storeName &&
      show.status !== "ended" &&
      show.status !== "cancelled"
  );

  const scheduleLabel = new Intl.DateTimeFormat(
    locale === "sk" ? "sk-SK" : locale === "cs" ? "cs-CZ" : "en-GB",
    {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }
  ).format(scheduledFor);

  const submitShow = async () => {
    if (!sellerReadiness.ready) {
      Alert.alert(t("sellerReadinessNeededTitle"), t("sellerReadinessNeededBody"));
      navigation.navigate("SellerReadiness");
      return;
    }

    if (!title.trim() || !description.trim()) {
      return;
    }

    try {
      setSubmitting(true);
      const created = await createShow({
        title: title.trim(),
        description: description.trim(),
        scheduledFor: scheduledFor.toISOString(),
        category: t("categoryCollectibles"),
        sellerName: sellerSummary.storeName
      });

      setManagedShow(created.id);
      setTitle("");
      setDescription("");
      navigation.navigate("ShowSetup", { showId: created.id });
    } catch (error) {
      const message = error instanceof Error ? error.message : t("streamSyncFailedBody");
      Alert.alert(t("streamSyncFailedTitle"), message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDateChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (!selectedDate) {
      return;
    }

    setDraftDate(selectedDate);

    if (Platform.OS === "android" && pickerMode === "date") {
      setPickerMode("time");
      return;
    }

    if (Platform.OS === "android" && pickerMode === "time") {
      setScheduledFor(selectedDate);
      setDateModalVisible(false);
      setPickerMode("date");
    }
  };

  const confirmIosDate = () => {
    setScheduledFor(draftDate);
    setDateModalVisible(false);
    setPickerMode("date");
  };

  if (!sellerReadiness.ready) {
    return (
      <Screen>
        <SellerGate
          eyebrow={t("sellerHub")}
          title={t("sellerGateTitle")}
          body={t("sellerGateBody")}
          cardTitle={t("sellerReadiness")}
          cardBody={t("sellerGateHelp")}
          ctaLabel={t("becomeSeller")}
          onPress={() => navigation.navigate("SellerReadiness")}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#090612", "#161028", "#1C7CFF"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("sellerHub")}</Text>
          <Text style={styles.heroTitle}>{sellerSummary.storeName}</Text>
          <Text style={styles.heroSubtitle}>{t("sellPrepBody")}</Text>
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("newShow")}</Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>{t("sellShowCreateBody")}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t("showTitle")}
            placeholderTextColor={colors.mutedText}
            style={[styles.input, { color: colors.text, backgroundColor: colors.secondarySurface }]}
          />
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder={t("showDescription")}
            placeholderTextColor={colors.mutedText}
            multiline
            style={[styles.input, styles.textarea, { color: colors.text, backgroundColor: colors.secondarySurface }]}
          />
          <Pressable
            style={[styles.selectorButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => {
              setDraftDate(scheduledFor);
              setPickerMode("date");
              setDateModalVisible(true);
            }}
          >
            <Text style={[styles.selectorLabel, { color: colors.mutedText }]}>{t("scheduleTime")}</Text>
            <Text style={[styles.selectorValue, { color: colors.text }]}>{scheduleLabel}</Text>
          </Pressable>
          <Pressable
            style={[styles.ctaButton, { backgroundColor: colors.primary, opacity: submitting ? 0.7 : 1 }]}
            onPress={submitShow}
            disabled={submitting}
          >
            <Text style={styles.ctaButtonText}>{submitting ? t("pleaseWait") : t("createShow")}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("streamLineups")}</Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>{t("sellManageBody")}</Text>
          {sellerShows.map((show) => (
            <SwipeableShowRow
              key={show.id}
              show={show}
              colors={colors}
              statusLabel={t(show.status === "live" ? "liveNow" : "scheduled")}
              openLabel={t("openLineup")}
              itemsQueuedLabel={t("itemsQueued")}
              deleteHint={t("swipeToDeleteHint")}
              onOpen={() => {
                setManagedShow(show.id);
                navigation.navigate("ShowSetup", { showId: show.id });
              }}
              onDelete={() =>
                Alert.alert(t("cancelStreamTitle"), t("cancelStreamBody"), [
                  { text: t("cancel") },
                  {
                    text: t("cancelStreamAction"),
                    style: "destructive",
                    onPress: async () => {
                      await cancelShow(show.id);
                    }
                  }
                ])
              }
            />
          ))}
        </View>
      </ScrollView>

      <Modal animationType="slide" transparent visible={dateModalVisible} onRequestClose={() => setDateModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t("chooseDateTime")}</Text>
            <DateTimePicker
              value={draftDate}
              mode={pickerMode}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onChange={handleDateChange}
            />
            {Platform.OS === "ios" ? (
              <View style={styles.modalActions}>
                <Pressable style={[styles.secondaryButton, { borderColor: colors.border }]} onPress={() => setDateModalVisible(false)}>
                  <Text style={[styles.secondaryText, { color: colors.text }]}>{t("cancel")}</Text>
                </Pressable>
                <Pressable
                  style={[styles.secondaryButton, { borderColor: colors.border }]}
                  onPress={() => setPickerMode((current) => (current === "date" ? "time" : "date"))}
                >
                  <Text style={[styles.secondaryText, { color: colors.text }]}>{pickerMode === "date" ? t("time") : t("date")}</Text>
                </Pressable>
                <Pressable style={[styles.secondaryButton, { backgroundColor: colors.primary }]} onPress={confirmIosDate}>
                  <Text style={styles.ctaButtonText}>{t("saveSelection")}</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16
  },
  hero: {
    borderRadius: 28,
    padding: 20,
    gap: 8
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
    fontSize: 30,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "#DCE6FF",
    fontSize: 15,
    lineHeight: 22
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 12
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  helper: {
    fontSize: 13,
    lineHeight: 18
  },
  input: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15
  },
  textarea: {
    minHeight: 92,
    textAlignVertical: "top"
  },
  selectorButton: {
    minHeight: 64,
    borderRadius: 18,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 14,
    gap: 4
  },
  selectorLabel: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  selectorValue: {
    fontSize: 15,
    fontWeight: "700"
  },
  ctaButton: {
    minHeight: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center"
  },
  ctaButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700"
  },
  showRow: {
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  swipeShell: {
    overflow: "hidden",
    borderRadius: 18,
    position: "relative"
  },
  deleteRailWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "flex-end"
  },
  deleteActionRail: {
    width: DELETE_REVEAL_WIDTH,
    height: "100%",
    borderRadius: 18,
    backgroundColor: "#451021",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  deleteHint: {
    color: "#FFD7E3",
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
    paddingHorizontal: 8
  },
  deleteCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FF5E8A"
  },
  deleteCircleText: {
    color: "#FFFFFF",
    fontSize: 24,
    lineHeight: 24,
    fontWeight: "900"
  },
  swipeCard: {
    borderWidth: 1,
    borderRadius: 18
  },
  showRowInner: {
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  showCopy: {
    flex: 1,
    gap: 4
  },
  showTitle: {
    fontSize: 16,
    fontWeight: "800"
  },
  showMeta: {
    fontSize: 13
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  pillText: {
    color: "#07101F",
    fontSize: 12,
    fontWeight: "900"
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "flex-end"
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  modalActions: {
    flexDirection: "row",
    gap: 8
  },
  secondaryButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryText: {
    fontWeight: "700"
  }
});
