import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";

const formatPlacedAt = (value: string, locale: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(parsed);
};

export const OrdersScreen = () => {
  const { colors } = useTheme();
  const { apiStatus, refreshRemoteData, t, orders, locale } = useApp();
  const dateLocale = locale === "sk" ? "sk-SK" : locale === "cs" ? "cs-CZ" : "en-GB";

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#090612", "#17112B", "#5A25D6"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("buyerOrders")}</Text>
          <Text style={styles.heroTitle}>{t("ordersHeroTitle")}</Text>
          <Text style={styles.heroSubtitle}>{t("ordersSubtitle")}</Text>
          <View style={styles.heroStatsRow}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>{orders.length}</Text>
              <Text style={styles.heroStatLabel}>{t("ordersCount")}</Text>
            </View>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatValue}>
                {orders.filter((order) => order.status === "fulfillment_pending").length}
              </Text>
              <Text style={styles.heroStatLabel}>{t("ordersPreparing")}</Text>
            </View>
          </View>
        </LinearGradient>

        <Pressable
          style={[styles.refreshCard, { backgroundColor: "#120D23", borderColor: "#31245A" }]}
          onPress={refreshRemoteData}
        >
          <Text style={[styles.refreshTitle, { color: colors.text }]}>
            {apiStatus === "ready"
              ? t("apiReady")
              : apiStatus === "loading"
                ? t("apiLoading")
                : t("apiFallback")}
          </Text>
        </Pressable>

        {orders.map((order) => (
          <View key={order.id} style={[styles.card, { backgroundColor: "#17112B", borderColor: "#31245A" }]}>
            <Text style={[styles.orderId, { color: colors.text }]}>{order.id}</Text>
            <Text style={[styles.orderMeta, { color: colors.text }]}>{order.showTitle}</Text>
            <Text style={[styles.orderSub, { color: colors.mutedText }]}>
              {order.sellerName} · {formatPlacedAt(order.placedAt, dateLocale)}
            </Text>
            <View style={styles.row}>
              <Text style={[styles.status, { color: colors.primary }]}>{t(`orderStatus_${order.status}`)}</Text>
              <Text style={[styles.total, { color: colors.text }]}>{order.totalLabel}</Text>
            </View>
            {order.shipmentGroupLabel ? (
              <Text style={[styles.shipmentGroup, { color: colors.mutedText }]}>
                {t("shipmentGroup")}: {order.shipmentGroupLabel}
              </Text>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 14
  },
  hero: {
    borderRadius: 28,
    padding: 20,
    gap: 8,
    shadowColor: "#7B40FF",
    shadowOpacity: 0.22,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 7
  },
  heroEyebrow: {
    color: "#71FFF4",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase"
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    lineHeight: 32,
    fontWeight: "800"
  },
  heroSubtitle: {
    color: "#DAD5FF",
    fontSize: 14,
    lineHeight: 20
  },
  heroStatsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4
  },
  heroStat: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "rgba(20,201,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(111,248,240,0.24)",
    padding: 12,
    gap: 2
  },
  heroStatValue: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "900"
  },
  heroStatLabel: {
    color: "#DCE6FF",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase"
  },
  refreshCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 14,
    shadowColor: "#17D4FF",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2
  },
  refreshTitle: {
    fontSize: 14,
    fontWeight: "700"
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 6,
    shadowColor: "#7B40FF",
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 2
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6
  },
  orderId: {
    fontSize: 17,
    fontWeight: "800"
  },
  orderMeta: {
    fontSize: 15,
    fontWeight: "600"
  },
  orderSub: {
    fontSize: 14
  },
  status: {
    fontSize: 14,
    fontWeight: "700"
  },
  total: {
    fontSize: 15,
    fontWeight: "700"
  },
  shipmentGroup: {
    fontSize: 12,
    marginTop: 4
  }
});
