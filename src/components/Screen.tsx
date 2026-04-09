import React from "react";
import { SafeAreaView, StyleSheet, ViewStyle } from "react-native";

import { useTheme } from "../hooks/useTheme";

export const Screen = ({
  children,
  style,
}: React.PropsWithChildren<{ style?: ViewStyle }>) => {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }, style]}>
      {children}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
