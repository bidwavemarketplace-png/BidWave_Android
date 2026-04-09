import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { DealLabel } from "../types";
import { useTheme } from "../hooks/useTheme";

export const DealBadge = ({ label }: { label: DealLabel }) => {
  const { colors } = useTheme();
  const backgroundColor =
    label === "GOOD DEAL"
      ? colors.success
      : label === "MEDIUM"
        ? colors.warning
        : colors.danger;

  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={styles.text}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  text: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 0.4,
  },
});
