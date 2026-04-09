import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";

import { ProductCard, trendingItemToCard } from "../components/ProductCard";
import { Screen } from "../components/Screen";
import { SearchInput } from "../components/SearchInput";
import { FREE_DAILY_SCAN_LIMIT, trendingItems } from "../constants/mockData";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

export const HomeScreen = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { analyzeProduct, profile, scansRemaining } = useApp();
  const [query, setQuery] = useState("");
  const [loadingSearch, setLoadingSearch] = useState(false);

  const runSearch = async (productName?: string) => {
    const target = (productName ?? query).trim();
    if (!target) {
      Alert.alert("Enter a product", "Type a product name to analyze.");
      return;
    }

    try {
      setLoadingSearch(true);
      const analysis = await analyzeProduct({
        productName: target,
        source: "search",
      });
      navigation.navigate("Analysis", { analysis });
      setQuery("");
    } catch (error) {
      if (error instanceof Error && error.message === "FREE_LIMIT_REACHED") {
        navigation.navigate("Premium");
        return;
      }

      Alert.alert("Unable to analyze", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoadingSearch(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient
          colors={isDark ? ["#0C1726", "#133A5B"] : ["#DDF4FF", "#F9FDFF"]}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <View>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>Daily Flips</Text>
              <Text style={[styles.title, { color: colors.text }]}>Find deals worth reselling</Text>
            </View>
            <View
              style={[
                styles.limitChip,
                { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "#FFFFFF80" },
              ]}
            >
              <Text style={[styles.limitText, { color: colors.text }]}>
                {profile?.premium ? "Premium" : `${scansRemaining}/${FREE_DAILY_SCAN_LIMIT} scans left`}
              </Text>
            </View>
          </View>

          <SearchInput
            value={query}
            placeholder="Search product name"
            onChangeText={setQuery}
          />

          <View style={styles.heroActions}>
            <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={() => runSearch()}>
              <Text style={styles.primaryButtonText}>{loadingSearch ? "Analyzing..." : "Analyze now"}</Text>
            </Pressable>
            <Pressable
              style={[
                styles.secondaryButton,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => navigation.navigate("ScanProduct")}
            >
              <Feather name="camera" size={18} color={colors.text} />
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Scan product</Text>
            </Pressable>
          </View>
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Trending profitable items</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.mutedText }]}>
            Simulated based on Facebook Marketplace and Vinted comps
          </Text>
        </View>

        <View style={styles.cardList}>
          {trendingItems.map((item) => (
            <ProductCard
              key={item.id}
              {...trendingItemToCard(item)}
              imageUrl={`https://picsum.photos/seed/${item.id}/200/200`}
              onPress={() => runSearch(item.name)}
            />
          ))}
        </View>

        <View
          style={[
            styles.hotDealCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.hotDealEyebrow, { color: colors.warning }]}>Hot deal alert</Text>
          <Text style={[styles.hotDealTitle, { color: colors.text }]}>Vintage tech is moving fastest this week</Text>
          <Text style={[styles.hotDealSubtitle, { color: colors.mutedText }]}>
            Use the scanner on handheld consoles, headphones, and cameras. ROI is trending 28% to 60% in the mock feed.
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 22,
  },
  hero: {
    borderRadius: 30,
    padding: 20,
    gap: 18,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 8,
  },
  title: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "800",
    maxWidth: 220,
  },
  limitChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  limitText: {
    fontWeight: "700",
    fontSize: 12,
  },
  heroActions: {
    gap: 12,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 16,
  },
  secondaryButton: {
    minHeight: 54,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontWeight: "700",
    fontSize: 16,
  },
  sectionHeader: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
  },
  sectionSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  cardList: {
    gap: 12,
  },
  hotDealCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
    gap: 10,
    marginBottom: 24,
  },
  hotDealEyebrow: {
    fontSize: 13,
    fontWeight: "700",
  },
  hotDealTitle: {
    fontSize: 20,
    fontWeight: "800",
  },
  hotDealSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
});
