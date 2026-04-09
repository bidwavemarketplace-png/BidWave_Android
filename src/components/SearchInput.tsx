import React from "react";
import { Feather } from "@expo/vector-icons";
import { StyleSheet, TextInput, View } from "react-native";

import { useTheme } from "../hooks/useTheme";

type Props = {
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
};

export const SearchInput = ({ value, placeholder, onChangeText }: Props) => {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Feather name="search" size={18} color={colors.mutedText} />
      <TextInput
        style={[styles.input, { color: colors.text }]}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedText}
        value={value}
        onChangeText={onChangeText}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    gap: 10,
    minHeight: 56,
  },
  input: {
    flex: 1,
    fontSize: 16,
  },
});
