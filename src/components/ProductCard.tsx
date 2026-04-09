import React from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";

import { ProductAnalysis, TrendingItem } from "../types";
import { useTheme } from "../hooks/useTheme";
import { formatKc } from "../utils/currency";

type Props = {
  title: string;
  subtitle: string;
  imageUrl?: string;
  rightText: string;
  onPress?: () => void;
  favorite?: boolean;
  onToggleFavorite?: () => void;
};

export const ProductCard = ({
  title,
  subtitle,
  imageUrl,
  rightText,
  onPress,
  favorite,
  onToggleFavorite,
}: Props) => {
  const { colors } = useTheme();
  const resolvedImage =
    imageUrl ??
    "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80";

  return (
    <Pressable
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
      onPress={onPress}
    >
      <Image source={{ uri: resolvedImage }} style={styles.image} />
      <View style={styles.body}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedText }]} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>
      <View style={styles.trailing}>
        <Text style={[styles.trailingText, { color: colors.primary }]}>{rightText}</Text>
        {onToggleFavorite ? (
          <Pressable onPress={onToggleFavorite} hitSlop={10}>
            <Feather
              name={favorite ? "heart" : "bookmark"}
              size={18}
              color={favorite ? colors.accent : colors.mutedText}
            />
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
};

export const trendingItemToCard = (item: TrendingItem) => ({
  title: item.name,
  subtitle: `${item.category} · Buy ${formatKc(item.estimatedBuyPrice)}`,
  rightText: `${item.roi}% ROI`,
});

export const analysisToCard = (item: ProductAnalysis) => ({
  title: item.productName,
  subtitle: `${formatKc(item.buyPrice)} -> ${formatKc(item.sellPrice)}`,
  imageUrl: item.imageUrl,
  rightText: `${item.roi}%`,
});

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 22,
    borderWidth: 1,
  },
  image: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: "#CBD5E1",
  },
  body: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  trailing: {
    alignItems: "flex-end",
    gap: 12,
  },
  trailingText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
