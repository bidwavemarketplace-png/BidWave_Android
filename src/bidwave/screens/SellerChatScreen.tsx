import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { ScalePressable } from "../components/ScalePressable";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

const Pressable = ScalePressable;

export const SellerChatScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "SellerChat">>();
  const { colors } = useTheme();
  const { currentProfileName, getSellerConversation, refreshSellerConversation, sendSellerMessage, t } = useApp();
  const [chatInput, setChatInput] = useState("");

  const sellerName = route.params.sellerName;
  const conversation = useMemo(() => getSellerConversation(sellerName), [getSellerConversation, sellerName]);

  useEffect(() => {
    void refreshSellerConversation(sellerName);
    // Intentionally key only by seller so we don't re-fetch on every context rerender.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sellerName]);

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <Pressable
            style={[styles.backButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={18} color={colors.text} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.text }]}>{sellerName}</Text>
        </View>

        <ScrollView contentContainerStyle={styles.thread} showsVerticalScrollIndicator={false}>
          {conversation.length ? (
            conversation.map((message) => {
              const ownMessage = message.author.trim().toLowerCase() === currentProfileName.trim().toLowerCase();
              return (
                <View
                  key={message.id}
                  style={[
                    styles.chatBubble,
                    ownMessage
                      ? { backgroundColor: colors.primary, alignSelf: "flex-end" }
                      : { backgroundColor: colors.secondarySurface, alignSelf: "flex-start" }
                  ]}
                >
                  <Text style={[styles.chatAuthor, { color: ownMessage ? "#07101F" : colors.mutedText }]}>
                    {message.author}
                  </Text>
                  <Text style={[styles.chatText, { color: ownMessage ? "#07101F" : colors.text }]}>{message.text}</Text>
                </View>
              );
            })
          ) : (
            <Text style={[styles.emptyText, { color: colors.mutedText }]}>{t("sellerChatEmpty")}</Text>
          )}
        </ScrollView>

        <View style={styles.chatComposer}>
          <TextInput
            value={chatInput}
            onChangeText={setChatInput}
            placeholder={t("sellerChatPlaceholder")}
            placeholderTextColor={colors.mutedText}
            style={[styles.chatInput, { backgroundColor: colors.secondarySurface, color: colors.text }]}
          />
          <Pressable
            style={[styles.chatSendButton, { backgroundColor: colors.primary }]}
            onPress={async () => {
              await sendSellerMessage(sellerName, chatInput);
              setChatInput("");
            }}
          >
            <Text style={styles.primaryButtonText}>{t("sendMessage")}</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 14,
    paddingBottom: 24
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
  thread: {
    gap: 10,
    paddingBottom: 12
  },
  chatBubble: {
    maxWidth: "88%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 4
  },
  chatAuthor: {
    fontSize: 11,
    fontWeight: "800"
  },
  chatText: {
    fontSize: 14,
    lineHeight: 20
  },
  emptyText: {
    fontSize: 15,
    lineHeight: 22
  },
  chatComposer: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center"
  },
  chatInput: {
    flex: 1,
    minHeight: 48,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 15
  },
  chatSendButton: {
    minHeight: 48,
    minWidth: 96,
    borderRadius: 16,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryButtonText: {
    color: "#07101F",
    fontSize: 15,
    fontWeight: "900"
  }
});
