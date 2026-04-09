import React, { useMemo, useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import DateTimePicker, { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { Platform, Modal } from "react-native";
import { Picker } from "@react-native-picker/picker";
import * as ImagePicker from "expo-image-picker";

import { Screen } from "../components/Screen";
import { TransientNotice } from "../components/TransientNotice";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

export const ShowSetupScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "ShowSetup">>();
  const { getShowById, addQueueItem, moveQueueItem, cancelShow, updateShow, setManagedShow, t } = useApp();
  const show = getShowById(route.params.showId);
  const [title, setTitle] = useState("");
  const categoryKeys = [
    "categoryPokemonCards",
    "categorySportsCards",
    "categorySealedProduct",
    "categoryVintageFashion",
    "categorySneakers",
    "categoryCollectibles"
  ] as const;
  const [category, setCategory] = useState<(typeof categoryKeys)[number]>("categoryPokemonCards");
  const [mode, setMode] = useState<"auction" | "buy_now">("auction");
  const [price, setPrice] = useState("");
  const [currency, setCurrency] = useState<"EUR" | "CZK">("EUR");
  const [editTitle, setEditTitle] = useState(show?.title ?? "");
  const [editDescription, setEditDescription] = useState(show?.description ?? "");
  const [scheduledFor, setScheduledFor] = useState(new Date());
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [categoryModalVisible, setCategoryModalVisible] = useState(false);
  const [pickerMode, setPickerMode] = useState<"date" | "time">("date");
  const [draftDate, setDraftDate] = useState(new Date());
  const [notice, setNotice] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const items = useMemo(
    () => [...(show?.items ?? [])].sort((left, right) => (left.queuePosition ?? 0) - (right.queuePosition ?? 0)),
    [show]
  );

  if (!show) {
    return (
      <Screen>
        <View style={styles.centered}>
          <Text style={{ color: colors.text }}>{t("showNotFound")}</Text>
        </View>
      </Screen>
    );
  }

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

  const pickLotImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("authFailed"), t("photoPermissionBody"));
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true
    });

    if (!result.canceled && result.assets[0]?.uri) {
      setImageUrl(result.assets[0].uri);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#090612", "#161028", "#1C7CFF"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("streamLineup")}</Text>
          <Text style={styles.heroTitle}>{show.title}</Text>
          <Text style={styles.heroSubtitle}>{t("showSetupBody")}</Text>
          {show.status === "scheduled" ? (
            <Pressable
              style={[styles.cancelShowButton, { borderColor: "rgba(255,255,255,0.18)" }]}
              onPress={() =>
                Alert.alert(t("cancelStreamTitle"), t("cancelStreamBody"), [
                  { text: t("cancel") },
                  {
                    text: t("cancelStreamAction"),
                    style: "destructive",
                    onPress: async () => {
                      await cancelShow(show.id);
                      navigation.goBack();
                    }
                  }
                ])
              }
            >
              <Text style={styles.cancelShowButtonText}>{t("cancelStreamAction")}</Text>
            </Pressable>
          ) : null}
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("editStreamTitle")}</Text>
          <TextInput
            value={editTitle}
            onChangeText={setEditTitle}
            placeholder={t("showTitle")}
            placeholderTextColor={colors.mutedText}
            style={[styles.input, { color: colors.text, backgroundColor: colors.secondarySurface }]}
          />
          <TextInput
            value={editDescription}
            onChangeText={setEditDescription}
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
            <Text style={[styles.selectorValue, { color: colors.text }]}>
              {new Intl.DateTimeFormat("en-GB", {
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit"
              }).format(scheduledFor)}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.ctaButton, { backgroundColor: colors.primary }]}
            onPress={async () => {
              await updateShow({
                showId: show.id,
                title: editTitle.trim(),
                description: editDescription.trim(),
                scheduledFor: scheduledFor.toISOString()
              });
            }}
          >
            <Text style={styles.ctaButtonText}>{t("saveStreamChanges")}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("addToQueue")}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t("queueItemTitle")}
            placeholderTextColor={colors.mutedText}
            style={[styles.input, { color: colors.text, backgroundColor: colors.secondarySurface }]}
          />
          <Pressable
            style={[styles.selectorButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => setCategoryModalVisible(true)}
          >
            <Text style={[styles.selectorLabel, { color: colors.mutedText }]}>{t("category")}</Text>
            <Text style={[styles.selectorValue, { color: colors.text }]}>{t(category)}</Text>
          </Pressable>
          <View style={styles.modeRow}>
            <Pressable
              style={[
                styles.modeButton,
                { borderColor: mode === "auction" ? colors.primary : colors.border, backgroundColor: colors.secondarySurface }
              ]}
              onPress={() => setMode("auction")}
            >
              <Text style={[styles.modeButtonText, { color: colors.text }]}>{t("currentAuction")}</Text>
            </Pressable>
            <Pressable
              style={[
                styles.modeButton,
                { borderColor: mode === "buy_now" ? colors.primary : colors.border, backgroundColor: colors.secondarySurface }
              ]}
              onPress={() => setMode("buy_now")}
            >
              <Text style={[styles.modeButtonText, { color: colors.text }]}>{t("buyNow")}</Text>
            </Pressable>
          </View>
          {mode === "buy_now" ? (
            <Text style={[styles.helper, { color: colors.mutedText }]}>{t("fixedPriceLabel")}</Text>
          ) : (
            <Text style={[styles.helper, { color: colors.mutedText }]}>{t("startingPriceLabel")}</Text>
          )}
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder="54"
            placeholderTextColor={colors.mutedText}
            keyboardType="decimal-pad"
            style={[styles.input, { color: colors.text, backgroundColor: colors.secondarySurface }]}
          />
          <View style={styles.modeRow}>
            {(["EUR", "CZK"] as const).map((item) => (
              <Pressable
                key={item}
                style={[
                  styles.modeButton,
                  { borderColor: currency === item ? colors.primary : colors.border, backgroundColor: colors.secondarySurface }
                ]}
                onPress={() => setCurrency(item)}
              >
                <Text style={[styles.modeButtonText, { color: colors.text }]}>{item}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable
            style={[styles.selectorButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={pickLotImage}
          >
            <Text style={[styles.selectorLabel, { color: colors.mutedText }]}>{t("lotPhoto")}</Text>
            <Text style={[styles.selectorValue, { color: colors.text }]}>
              {imageUrl ? t("lotPhotoSelected") : t("lotPhotoAdd")}
            </Text>
          </Pressable>
          {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.imagePreview} /> : null}
          <Pressable
            style={[styles.ctaButton, { backgroundColor: colors.warning }]}
            onPress={async () => {
              if (!title.trim()) {
                return;
              }

              await addQueueItem(show.id, {
                title: title.trim(),
                category: t(category),
                mode,
                currency,
                imageUrl,
                startPrice: mode === "auction" ? Number(price) || undefined : undefined,
                buyNowPrice: mode === "buy_now" ? Number(price) || undefined : undefined
              });
              setTitle("");
              setPrice("");
              setCurrency("EUR");
              setImageUrl("");
              setNotice(t("lotAddedToast"));
              setTimeout(() => setNotice(""), 1000);
            }}
          >
            <Text style={styles.ctaButtonText}>{t("addToQueue")}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("streamLineup")}</Text>
              <Text style={[styles.helper, { color: colors.mutedText }]}>{t("lineupOrderBody")}</Text>
            </View>
            <Pressable
              style={[styles.openStreamButton, { backgroundColor: colors.primary }]}
              onPress={() => {
                setManagedShow(show.id);
                navigation.navigate("MainTabs");
              }}
            >
              <Text style={styles.openStreamText}>{t("openStreamTab")}</Text>
            </Pressable>
          </View>

          {items.map((item) => (
            <View key={item.id} style={[styles.queueRow, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}>
              <View style={[styles.queueIndex, { backgroundColor: colors.primary }]}>
                <Text style={styles.queueIndexText}>{item.queuePosition ?? "-"}</Text>
              </View>
              <View style={styles.queueCopy}>
                <Text style={[styles.queueTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.queueMeta, { color: colors.mutedText }]}>
                  {[item.category, item.lotStatus ?? "queued"].filter(Boolean).join(" · ")}
                </Text>
              </View>
              <View style={styles.queueActions}>
                <Pressable
                  style={[styles.queueActionButton, { borderColor: colors.border }]}
                  onPress={() => moveQueueItem(show.id, item.id, "up")}
                >
                  <Feather name="chevron-up" size={18} color={colors.text} />
                </Pressable>
                <Pressable
                  style={[styles.queueActionButton, { borderColor: colors.border }]}
                  onPress={() => moveQueueItem(show.id, item.id, "down")}
                >
                  <Feather name="chevron-down" size={18} color={colors.text} />
                </Pressable>
              </View>
            </View>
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

      <Modal
        animationType="slide"
        transparent
        visible={categoryModalVisible}
        onRequestClose={() => setCategoryModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t("chooseCategory")}</Text>
            <View style={[styles.pickerShell, { borderColor: colors.border }]}>
              <Picker selectedValue={category} onValueChange={(value) => setCategory(value as (typeof categoryKeys)[number])}>
                {categoryKeys.map((item) => (
                  <Picker.Item key={item} label={t(item)} value={item} />
                ))}
              </Picker>
            </View>
            <Pressable style={[styles.ctaButton, { backgroundColor: colors.primary }]} onPress={() => setCategoryModalVisible(false)}>
              <Text style={styles.ctaButtonText}>{t("saveSelection")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <TransientNotice message={notice} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center"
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
  cancelShowButton: {
    alignSelf: "flex-start",
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "rgba(255,106,154,0.18)"
  },
  cancelShowButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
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
  modeRow: {
    flexDirection: "row",
    gap: 10
  },
  modeButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  modeButtonText: {
    fontSize: 13,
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
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12
  },
  helper: {
    fontSize: 13,
    lineHeight: 18
  },
  openStreamButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignSelf: "flex-start"
  },
  openStreamText: {
    color: "#07101F",
    fontWeight: "900",
    fontSize: 12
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
  pickerShell: {
    borderWidth: 1,
    borderRadius: 18,
    overflow: "hidden"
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
  queueActions: {
    gap: 8
  },
  queueActionButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  queueTitle: {
    fontSize: 15,
    fontWeight: "700"
  },
  queueMeta: {
    fontSize: 13
  },
  imagePreview: {
    width: "100%",
    height: 180,
    borderRadius: 20,
    marginTop: -4
  }
});
