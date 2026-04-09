import React from "react";
import { StyleSheet, Text, View } from "react-native";

type TransientNoticeProps = {
  message: string;
};

export const TransientNotice = ({ message }: TransientNoticeProps) => {
  if (!message) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.wrap}>
      <View style={styles.toast}>
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 28,
    alignItems: "center",
    zIndex: 40
  },
  toast: {
    maxWidth: "92%",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: "rgba(12, 12, 24, 0.94)",
    borderWidth: 1,
    borderColor: "rgba(141, 245, 255, 0.18)"
  },
  text: {
    color: "#F7FBFF",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center"
  }
});
