import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useNavigation } from "@react-navigation/native";

import { Screen } from "../components/Screen";
import { FREE_DAILY_SCAN_LIMIT } from "../constants/mockData";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

export const AccountScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { signOut, user } = useAuth();
  const { profile, scansRemaining } = useApp();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Account</Text>
        <Text style={[styles.subtitle, { color: colors.mutedText }]}>
          Manage plan, scanning limits, and your saved resale workflow.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{user?.email}</Text>
          <Text style={[styles.cardSubtitle, { color: colors.mutedText }]}>
            {profile?.premium ? "Premium unlocked" : "Free plan"}
          </Text>
          <Text style={[styles.statLine, { color: colors.text }]}>
            Daily scans: {profile?.premium ? "Unlimited" : `${FREE_DAILY_SCAN_LIMIT - scansRemaining}/${FREE_DAILY_SCAN_LIMIT}`}
          </Text>
        </View>

        {!profile?.premium ? (
          <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={() => navigation.navigate("Premium")}>
            <Text style={styles.primaryButtonText}>Upgrade to Premium</Text>
          </Pressable>
        ) : null}

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Where your data lives</Text>
          <Text style={[styles.cardSubtitle, { color: colors.mutedText }]}>
            Auth and history are stored with Firebase when configured, with AsyncStorage fallback for local demo mode.
          </Text>
        </View>

        <Pressable style={[styles.secondaryButton, { borderColor: colors.border }]} onPress={signOut}>
          <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Sign out</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 14,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  cardSubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
  statLine: {
    fontSize: 15,
    fontWeight: "600",
    marginTop: 4,
  },
  primaryButton: {
    minHeight: 54,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  secondaryButton: {
    minHeight: 54,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: "700",
  },
});
