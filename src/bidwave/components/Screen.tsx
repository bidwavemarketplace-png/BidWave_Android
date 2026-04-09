import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  ViewStyle
} from "react-native";

import { useTheme } from "../hooks/useTheme";

export const Screen = ({
  children,
  style,
  avoidKeyboard = true,
  keyboardVerticalOffset = 0
}: React.PropsWithChildren<{ style?: ViewStyle; avoidKeyboard?: boolean; keyboardVerticalOffset?: number }>) => {
  const { colors } = useTheme();

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={avoidKeyboard ? (Platform.OS === "ios" ? "padding" : "height") : undefined}
      keyboardVerticalOffset={avoidKeyboard ? keyboardVerticalOffset : 0}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }, style]}>
        {children}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  }
});
