import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";

import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Premium">;

export const PremiumScreen = ({ navigation }: Props) => {
  const { colors, isDark } = useTheme();
  const { upgradeToPremium } = useApp();

  const unlock = async () => {
    await upgradeToPremium();
    navigation.goBack();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <LinearGradient
          colors={isDark ? ["#0A1E14", "#114E31"] : ["#E8FFF1", "#F8FFFB"]}
          style={styles.hero}
        >
          <Text style={[styles.eyebrow, { color: colors.accent }]}>Premium</Text>
          <Text style={[styles.title, { color: colors.text }]}>Unlimited scans for power resellers</Text>
          <Text style={[styles.subtitle, { color: colors.mutedText }]}>
            Mock paywall for MVP testing. Flip the premium state instantly and keep scanning without daily limits.
          </Text>
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.feature, { color: colors.text }]}>Unlimited product scans</Text>
          <Text style={[styles.feature, { color: colors.text }]}>Saved favorites and history</Text>
          <Text style={[styles.feature, { color: colors.text }]}>Hot deal signals and faster workflow</Text>
        </View>

        <Pressable style={[styles.primaryButton, { backgroundColor: colors.accent }]} onPress={unlock}>
          <Text style={styles.primaryButtonText}>Unlock Premium (Mock)</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 18,
  },
  hero: {
    borderRadius: 28,
    padding: 22,
    gap: 12,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  feature: {
    fontSize: 16,
    fontWeight: "600",
  },
  primaryButton: {
    minHeight: 56,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
  },
});
