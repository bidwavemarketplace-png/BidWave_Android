import React from "react";
import { StyleSheet, Text, View } from "react-native";

import { useTheme } from "../hooks/useTheme";

type Props = {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning";
};

export const MetricCard = ({ label, value, tone = "default" }: Props) => {
  const { colors } = useTheme();
  const toneColor =
    tone === "success" ? colors.success : tone === "warning" ? colors.warning : colors.primary;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.label, { color: colors.mutedText }]}>{label}</Text>
      <Text style={[styles.value, { color: toneColor }]}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  value: {
    fontSize: 24,
    fontWeight: "700",
  },
});
