import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { useTheme } from "../hooks/useTheme";

type SellerGateProps = {
  eyebrow: string;
  title: string;
  body: string;
  cardTitle: string;
  cardBody: string;
  ctaLabel: string;
  onPress: () => void;
};

export const SellerGate = ({
  eyebrow,
  title,
  body,
  cardTitle,
  cardBody,
  ctaLabel,
  onPress
}: SellerGateProps) => {
  const { colors } = useTheme();

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={["#0A0715", "#1A1230", "#4377E8"]} style={styles.hero}>
        <Text style={styles.heroEyebrow}>{eyebrow}</Text>
        <Text style={styles.heroTitle}>{title}</Text>
        <Text style={styles.heroSubtitle}>{body}</Text>
      </LinearGradient>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{cardTitle}</Text>
        <Text style={[styles.cardBody, { color: colors.mutedText }]}>{cardBody}</Text>
        <Pressable style={[styles.ctaButton, { backgroundColor: colors.primary }]} onPress={onPress}>
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 16,
    paddingBottom: 120
  },
  hero: {
    borderRadius: 28,
    padding: 20,
    gap: 14
  },
  heroEyebrow: {
    color: "#71FFF4",
    textTransform: "uppercase",
    letterSpacing: 1.4,
    fontSize: 12,
    fontWeight: "800"
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 32,
    lineHeight: 40,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "#DCE6FF",
    fontSize: 16,
    lineHeight: 26
  },
  card: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 16
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "900"
  },
  cardBody: {
    fontSize: 15,
    lineHeight: 24
  },
  ctaButton: {
    minHeight: 56,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center"
  },
  ctaText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "900"
  }
});
