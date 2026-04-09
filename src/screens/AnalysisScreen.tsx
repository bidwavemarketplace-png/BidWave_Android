import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { DealBadge } from "../components/DealBadge";
import { MetricCard } from "../components/MetricCard";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";
import { formatKc } from "../utils/currency";

type Props = NativeStackScreenProps<RootStackParamList, "Analysis">;

export const AnalysisScreen = ({ navigation, route }: Props) => {
  const { analysis } = route.params;
  const { colors } = useTheme();
  const { isFavorite, toggleFavorite } = useApp();
  const favorite = isFavorite(analysis.id);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Pressable onPress={() => navigation.goBack()} style={styles.iconButton}>
            <Feather name="chevron-left" size={22} color={colors.text} />
          </Pressable>
          <Pressable onPress={() => toggleFavorite(analysis)} style={styles.iconButton}>
            <Feather name="heart" size={20} color={favorite ? colors.accent : colors.text} />
          </Pressable>
        </View>

        <Image source={{ uri: analysis.imageUrl }} style={styles.heroImage} />
        <View style={styles.headerBlock}>
          <DealBadge label={analysis.label} />
          <Text style={[styles.title, { color: colors.text }]}>{analysis.productName}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedText }]}>
            Source: {analysis.source} {analysis.barcode ? `· Barcode ${analysis.barcode}` : ""}
          </Text>
        </View>

        <View style={styles.metricRow}>
          <MetricCard label="Estimated buy" value={formatKc(analysis.buyPrice)} />
          <MetricCard label="Resale price" value={formatKc(analysis.sellPrice)} tone="success" />
        </View>
        <View style={styles.metricRow}>
          <MetricCard label="Profit" value={formatKc(analysis.profit)} tone="success" />
          <MetricCard label="ROI" value={`${analysis.roi}%`} tone={analysis.roi >= 10 ? "success" : "warning"} />
        </View>

        <View
          style={[
            styles.aiCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.aiTitle, { color: colors.text }]}>AI helper verdict</Text>
          <Text style={[styles.aiBody, { color: colors.mutedText }]}>
            {analysis.recommendation === "GOOD"
              ? "BUY: margin is strong enough to justify the flip after marketplace fees."
              : analysis.recommendation === "OK"
                ? "WATCH: workable margin, but negotiate the buy price before committing."
                : "SKIP: margin is too thin for an MVP resale strategy."}
          </Text>
        </View>

        <View
          style={[
            styles.marketCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.marketTitle, { color: colors.text }]}>Marketplace comps</Text>
          {analysis.marketplaces.map((marketplace) => (
            <View key={marketplace.marketplace} style={styles.marketRow}>
              <Text style={[styles.marketName, { color: colors.text }]}>{marketplace.marketplace}</Text>
              <Text style={[styles.marketValues, { color: colors.mutedText }]}>
                {formatKc(marketplace.avgBuyPrice)} / {formatKc(marketplace.avgSellPrice)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 18,
    paddingBottom: 36,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  iconButton: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  heroImage: {
    width: "100%",
    height: 260,
    borderRadius: 28,
    backgroundColor: "#CBD5E1",
  },
  headerBlock: {
    gap: 10,
  },
  title: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 14,
  },
  metricRow: {
    flexDirection: "row",
    gap: 12,
  },
  aiCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  aiTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  aiBody: {
    fontSize: 14,
    lineHeight: 22,
  },
  marketCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  marketTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  marketRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  marketName: {
    fontSize: 15,
    fontWeight: "600",
  },
  marketValues: {
    fontSize: 14,
  },
});
