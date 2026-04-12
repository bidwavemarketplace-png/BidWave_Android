import React, { useEffect, useMemo, useState } from "react";
import { Alert, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { ScalePressable } from "../components/ScalePressable";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { listBuyNowListingsFromApi } from "../lib/api";
import { BuyNowListing } from "../types";
import { RootStackParamList } from "../types";

const Pressable = ScalePressable;

export const SellerStoreScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "SellerStore">>();
  const { colors } = useTheme();
  const {
    buyNowProduct,
    getBuyNowListingsForSeller,
    isFavoriteProduct,
    isFavoriteSeller,
    refreshRemoteData,
    shows,
    t,
    toggleFavoriteProduct,
    toggleFavoriteSeller
  } = useApp();
  const [remoteItems, setRemoteItems] = useState<BuyNowListing[]>([]);

  const sellerName = route.params.sellerName;
  const highlightProductId = route.params.productId;
  const items = useMemo(() => {
    const merged = [...remoteItems, ...getBuyNowListingsForSeller(sellerName)];
    return merged.filter(
      (item, index, list) =>
        list.findIndex((candidate) => candidate.id === item.id) === index
    );
  }, [getBuyNowListingsForSeller, remoteItems, sellerName]);
  const scheduledShows = useMemo(
    () =>
      shows
        .filter((show) => show.sellerName === sellerName && show.status === "scheduled")
        .sort(
          (left, right) =>
            new Date(left.scheduledForIso ?? left.startsAt).getTime() -
            new Date(right.scheduledForIso ?? right.startsAt).getTime()
        ),
    [sellerName, shows]
  );
  const pastShows = useMemo(
    () =>
      shows
        .filter((show) => show.sellerName === sellerName && (show.status === "ended" || show.status === "cancelled"))
        .sort(
          (left, right) =>
            new Date(right.scheduledForIso ?? right.startsAt).getTime() -
            new Date(left.scheduledForIso ?? left.startsAt).getTime()
        ),
    [sellerName, shows]
  );

  useEffect(() => {
    void refreshRemoteData();
    // Refresh seller data once when this profile opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerName]);

  useEffect(() => {
    let active = true;

    const loadRemoteItems = async () => {
      try {
        const itemsFromApi = await listBuyNowListingsFromApi(sellerName);
        if (active) {
          setRemoteItems(itemsFromApi);
        }
      } catch {
        if (active) {
          setRemoteItems([]);
        }
      }
    };

    void loadRemoteItems();
    return () => {
      active = false;
    };
  }, [sellerName]);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Pressable
            style={[styles.backButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={18} color={colors.text} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{sellerName}</Text>
            <Text style={[styles.headerMeta, { color: colors.mutedText }]}>
              {scheduledShows.length} {t("sellerProfileScheduled")} · {items.length} {t("buyNow")}
            </Text>
          </View>
        </View>

        <View style={styles.profileActionRow}>
          <Pressable
            style={[styles.favoriteSellerButton, styles.profileActionButton, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => void toggleFavoriteSeller(sellerName)}
          >
            <Feather name="heart" size={16} color={colors.primary} />
            <Text style={[styles.favoriteSellerText, { color: colors.text }]}>
              {isFavoriteSeller(sellerName) ? t("sellerSaved") : t("saveSeller")}
            </Text>
          </Pressable>

          <Pressable
            style={[styles.favoriteSellerButton, styles.profileActionButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => navigation.navigate("SellerChat", { sellerName })}
          >
            <Feather name="message-circle" size={16} color={colors.primary} />
            <Text style={[styles.favoriteSellerText, { color: colors.text }]}>{t("chat")}</Text>
          </Pressable>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("sellerProfileScheduled")}</Text>
          {scheduledShows.length ? (
            scheduledShows.map((show) => (
              <Pressable
                key={show.id}
                style={[styles.showCard, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
                onPress={() => navigation.navigate("LiveShow", { showId: show.id })}
              >
                <View style={styles.showCopy}>
                  <Text style={[styles.showTitle, { color: colors.text }]}>{show.title}</Text>
                  <Text style={[styles.showMeta, { color: colors.mutedText }]}>{show.startsAt}</Text>
                  <Text style={[styles.showMeta, { color: colors.mutedText }]}>{show.items.length} {t("itemsQueued")}</Text>
                </View>
                <Text style={[styles.openLink, { color: colors.primary }]}>{t("openScheduledStream")}</Text>
              </Pressable>
            ))
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedText }]}>{t("noSellerStreams")}</Text>
          )}
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("productsSectionTitle")}</Text>
          {items.length ? (
            items.map((item) => {
              const highlighted = item.id === highlightProductId;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.productCard,
                    {
                      backgroundColor: colors.secondarySurface,
                      borderColor: highlighted ? colors.primary : colors.border
                    }
                  ]}
                >
                  <View style={styles.productTopRow}>
                    <View style={styles.thumb}>
                      {item.imageUrl ? (
                        <Image source={{ uri: item.imageUrl }} style={styles.thumbImage} />
                      ) : (
                        <Text style={[styles.thumbText, { color: colors.mutedText }]}>IMG</Text>
                      )}
                    </View>
                    <View style={styles.cardCopy}>
                      <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
                      <Text style={[styles.cardMeta, { color: colors.mutedText }]}>
                        {item.price.toFixed(2)} {item.currency}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.surface }]}
                      onPress={() => void toggleFavoriteProduct(item)}
                    >
                      <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                        {isFavoriteProduct(item.id) ? t("savedProduct") : t("saveProduct")}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[styles.primaryButton, { backgroundColor: colors.primary }]}
                      onPress={async () => {
                        try {
                          await buyNowProduct(item.id);
                          Alert.alert(t("buyNowPurchasedTitle"), t("buyNowPurchasedBody"));
                        } catch (error) {
                          Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("buyNowPurchaseFailed"));
                        }
                      }}
                    >
                      <Text style={styles.primaryButtonText}>{t("buyProduct")}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedText }]}>{t("sellerBuyNowEmpty")}</Text>
          )}
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t("sellerProfilePast")}</Text>
          {pastShows.length ? (
            pastShows.map((show) => (
              <View key={show.id} style={[styles.historyCard, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}>
                <Text style={[styles.showTitle, { color: colors.text }]}>{show.title}</Text>
                <Text style={[styles.showMeta, { color: colors.mutedText }]}>{show.startsAt}</Text>
                <View style={styles.historyLots}>
                  {show.items.map((item) => (
                    <Text key={item.id} style={[styles.historyLotText, { color: colors.text }]}>
                      • {item.title}
                    </Text>
                  ))}
                </View>
              </View>
            ))
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedText }]}>{t("noPastStreams")}</Text>
          )}
        </View>

      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 120
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  headerCopy: {
    flex: 1,
    gap: 4
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900"
  },
  headerMeta: {
    fontSize: 13,
    lineHeight: 18
  },
  profileActionRow: {
    flexDirection: "row",
    gap: 10
  },
  profileActionButton: {
    flex: 1
  },
  favoriteSellerButton: {
    minHeight: 48,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  favoriteSellerText: {
    fontSize: 15,
    fontWeight: "800"
  },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
    gap: 12
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "900"
  },
  showCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14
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
    fontSize: 13,
    lineHeight: 18
  },
  openLink: {
    fontSize: 13,
    fontWeight: "900"
  },
  productCard: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 14,
    gap: 12
  },
  productTopRow: {
    flexDirection: "row",
    gap: 12
  },
  thumb: {
    width: 88,
    height: 88,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.06)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  thumbImage: {
    width: "100%",
    height: "100%"
  },
  thumbText: {
    fontSize: 12,
    fontWeight: "800"
  },
  cardCopy: {
    flex: 1,
    gap: 6,
    justifyContent: "center"
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  cardMeta: {
    fontSize: 14,
    lineHeight: 20
  },
  actionRow: {
    flexDirection: "row",
    gap: 10
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "800"
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12
  },
  primaryButtonText: {
    color: "#07101F",
    fontSize: 15,
    fontWeight: "900"
  },
  historyCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    gap: 10
  },
  historyLots: {
    gap: 6
  },
  historyLotText: {
    fontSize: 13,
    lineHeight: 18
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22
  }
});
