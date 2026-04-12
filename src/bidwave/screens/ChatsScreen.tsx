import React, { useEffect } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { ScalePressable } from "../components/ScalePressable";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

const Pressable = ScalePressable;

export const ChatsScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors } = useTheme();
  const { getSellerChatThreadSummaries, refreshSellerChatThreads, t } = useApp();
  const threads = getSellerChatThreadSummaries();

  useEffect(() => {
    void refreshSellerChatThreads();
    // Intentionally run on mount; context rerenders should not restart inbox sync here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Pressable
            style={[styles.backButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={18} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{t("chatsTitle")}</Text>
        </View>

        {threads.length ? (
          threads.map((thread) => (
            <Pressable
              key={thread.sellerName}
              style={[styles.threadCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => navigation.navigate("SellerChat", { sellerName: thread.sellerName })}
            >
              <View style={styles.threadCopy}>
                <Text style={[styles.threadName, { color: colors.text }]}>{thread.sellerName}</Text>
                <Text style={[styles.threadPreview, { color: colors.mutedText }]} numberOfLines={2}>
                  {thread.lastMessage?.text ?? t("sellerChatEmpty")}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.mutedText} />
            </Pressable>
          ))
        ) : (
          <Text style={[styles.emptyText, { color: colors.mutedText }]}>{t("chatsEmpty")}</Text>
        )}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 120
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "900"
  },
  threadCard: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  threadCopy: {
    flex: 1,
    gap: 4
  },
  threadName: {
    fontSize: 18,
    fontWeight: "800"
  },
  threadPreview: {
    fontSize: 14,
    lineHeight: 20
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22
  }
});
