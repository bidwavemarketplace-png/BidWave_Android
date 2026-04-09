import React, { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";
import * as Google from "expo-auth-session/providers/google";

import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";
import { isPlaceholderUserProfile } from "../services/userProfile";
import { Locale, RootStackParamList } from "../types";

const locales: Locale[] = ["en", "sk", "cs"];
const USERNAME_CHANGE_COOLDOWN_DAYS = 14;

const getUsernameCooldownDaysLeft = (changedAt?: string) => {
  if (!changedAt) {
    return 0;
  }

  const changedTimestamp = Date.parse(changedAt);
  if (Number.isNaN(changedTimestamp)) {
    return 0;
  }

  const cooldownMs = USERNAME_CHANGE_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
  const remainingMs = changedTimestamp + cooldownMs - Date.now();
  if (remainingMs <= 0) {
    return 0;
  }

  return Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
};

export const AccountScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { deleteAccount, signOut, updateUsername, user, profile } = useAuth();
  const {
    addFavoriteLotKeyword,
    bidReadiness,
    favoriteLotKeywords,
    locale,
    orders,
    removeFavoriteLotKeyword,
    sellerReadiness,
    sellerSummary,
    setLocale,
    t
  } = useApp();
  const username =
    (!isPlaceholderUserProfile(profile) ? profile?.username?.trim() : "") ||
    user?.displayName?.trim() ||
    sellerSummary.storeName;
  const [editingUsername, setEditingUsername] = useState(false);
  const [savingUsername, setSavingUsername] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [showDeletePasswordModal, setShowDeletePasswordModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [nextUsername, setNextUsername] = useState(username);
  const [nextKeyword, setNextKeyword] = useState("");
  const googleConfig = useMemo(
    () => ({
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
    }),
    []
  );
  const [, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    iosClientId: googleConfig.iosClientId,
    androidClientId: googleConfig.androidClientId,
    webClientId: googleConfig.webClientId,
    scopes: ["profile", "email"]
  });
  const usernameCooldownDaysLeft = useMemo(
    () => getUsernameCooldownDaysLeft(profile?.usernameChangedAt),
    [profile?.usernameChangedAt]
  );
  const canEditUsername = usernameCooldownDaysLeft === 0;
  const wonOrders = useMemo(() => orders.filter((order) => order.kind === "won"), [orders]);
  const soldOrders = useMemo(() => orders.filter((order) => order.kind === "sold"), [orders]);

  useEffect(() => {
    if (!googleResponse) {
      return;
    }

    if (googleResponse.type !== "success") {
      setDeletingAccount(false);
      return;
    }

    const finishGoogleDelete = async () => {
      try {
        await deleteAccount({
          googleIdToken: googleResponse.authentication?.idToken ?? googleResponse.params?.id_token ?? null,
          googleAccessToken: googleResponse.authentication?.accessToken ?? null
        });
      } catch (error) {
        Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("deleteAccountFailed"));
      } finally {
        setDeletingAccount(false);
      }
    };

    void finishGoogleDelete();
  }, [deleteAccount, googleResponse, t]);

  const handleStartUsernameEdit = () => {
    if (!canEditUsername) {
      Alert.alert(t("authFailed"), t("usernameCooldownBody").replace("{days}", String(usernameCooldownDaysLeft)));
      return;
    }

    setNextUsername(username);
    setEditingUsername(true);
  };

  const handleSaveUsername = async () => {
    try {
      setSavingUsername(true);
      await updateUsername(nextUsername);
      setEditingUsername(false);
    } catch (error) {
      Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("authFailed"));
    } finally {
      setSavingUsername(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(t("deleteAccountTitle"), t("deleteAccountBody"), [
      { text: t("cancel") },
      {
        text: t("deleteAccountAction"),
        style: "destructive",
        onPress: async () => {
          if (user?.provider === "email") {
            setDeletePassword("");
            setShowDeletePasswordModal(true);
            return;
          }

          if (user?.provider === "google") {
            try {
              setDeletingAccount(true);
              const result = await promptGoogleAsync();
              if (result.type !== "success") {
                setDeletingAccount(false);
              }
            } catch (error) {
              setDeletingAccount(false);
              Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("deleteAccountFailed"));
            }
            return;
          }

          try {
            setDeletingAccount(true);
            await deleteAccount();
          } catch (error) {
            const errorMessage =
              error instanceof Error && error.message.includes("auth/requires-recent-login")
                ? t("deleteAccountRecentLogin")
                : error instanceof Error
                  ? error.message
                  : t("deleteAccountFailed");
            Alert.alert(t("authFailed"), errorMessage);
          } finally {
            setDeletingAccount(false);
          }
        }
      }
    ]);
  };

  const confirmDeleteWithPassword = async () => {
    try {
      setDeletingAccount(true);
      await deleteAccount({ password: deletePassword });
      setShowDeletePasswordModal(false);
      setDeletePassword("");
    } catch (error) {
      Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("deleteAccountFailed"));
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#432371", "#714674"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("account")}</Text>
          <Text style={styles.heroTitle}>{t("accountHeroTitle")}</Text>
          <Text style={styles.heroSubtitle}>{t("accountSubtitle")}</Text>
          <Text style={styles.heroSellerName}>{username}</Text>
          {user?.email ? <Text style={styles.heroSellerMeta}>{user.email}</Text> : null}
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("language")}</Text>
          <View style={styles.languageRow}>
            {locales.map((item) => {
              const active = item === locale;
              return (
                <Pressable
                  key={item}
                  onPress={() => setLocale(item)}
                  style={[
                    styles.languagePill,
                    {
                      backgroundColor: active ? colors.primary : colors.secondarySurface
                    }
                  ]}
                >
                  <Text style={[styles.languageText, { color: active ? "#FFFFFF" : colors.text }]}>
                    {item.toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {user ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.headerRow}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{t("account")}</Text>
              {!editingUsername ? (
                <Pressable onPress={handleStartUsernameEdit}>
                  <Text style={[styles.headerActionText, { color: canEditUsername ? colors.primary : colors.mutedText }]}>
                    {t("editContactDetails")}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.profileRow}>
              <Text style={[styles.profileLabel, { color: colors.mutedText }]}>{t("username")}</Text>
              {editingUsername ? (
                <TextInput
                  value={nextUsername}
                  onChangeText={setNextUsername}
                  autoCapitalize="none"
                  placeholder={t("username")}
                  placeholderTextColor={colors.mutedText}
                  style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
                />
              ) : (
                <Text style={[styles.profileValue, { color: colors.text }]}>{username}</Text>
              )}
            </View>

            {!canEditUsername && !editingUsername ? (
              <Text style={[styles.helper, { color: colors.mutedText }]}>
                {t("usernameCooldownBody").replace("{days}", String(usernameCooldownDaysLeft))}
              </Text>
            ) : null}

            <View style={styles.profileRow}>
              <Text style={[styles.profileLabel, { color: colors.mutedText }]}>{t("email")}</Text>
              <Text style={[styles.profileValue, { color: colors.text }]}>{user.email || "—"}</Text>
            </View>

            {editingUsername ? (
              <View style={styles.actionRow}>
                <Pressable
                  style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.secondarySurface }]}
                  onPress={() => {
                    setNextUsername(username);
                    setEditingUsername(false);
                  }}
                  disabled={savingUsername}
                >
                  <Text style={[styles.secondaryButtonText, { color: colors.text }]}>{t("cancel")}</Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryButton, { backgroundColor: colors.primary, opacity: savingUsername ? 0.7 : 1 }]}
                  onPress={handleSaveUsername}
                  disabled={savingUsername}
                >
                  <Text style={styles.primaryButtonText}>
                    {savingUsername ? t("accountContactSaving") : t("accountContactSave")}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ) : null}

        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.navigate("SellerReadiness")}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("sellerReadiness")}</Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>
            {sellerReadiness.ready ? t("sellerReadinessReady") : t("sellerReadinessNotReady")}
          </Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>
            {sellerReadiness.sellerType
              ? sellerReadiness.sellerType === "trader"
                ? t("sellerTypeTrader")
                : t("sellerTypeNonTrader")
              : t("sellerReadinessOpenSetup")}
          </Text>
        </Pressable>

        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => navigation.navigate("BidReadiness")}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("bidReadiness")}</Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>
            {bidReadiness.ready ? t("bidReadinessReady") : t("bidReadinessNotReady")}
          </Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>
            {bidReadiness.shippingAddressSummary ?? t("bidReadinessOpenSetup")}
          </Text>
        </Pressable>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("legalDocuments")}</Text>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "terms" })}>
            <Text style={[styles.legalLink, { color: colors.primary }]}>{t("legalTerms")}</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "sellerTerms" })}>
            <Text style={[styles.legalLink, { color: colors.primary }]}>{t("legalSellerTerms")}</Text>
          </Pressable>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "privacy" })}>
            <Text style={[styles.legalLink, { color: colors.primary }]}>{t("legalPrivacy")}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("favoriteKeywordsTitle")}</Text>
          <Text style={[styles.helper, { color: colors.mutedText }]}>{t("favoriteKeywordsBody")}</Text>
          <View style={styles.actionRow}>
            <TextInput
              value={nextKeyword}
              onChangeText={setNextKeyword}
              placeholder={t("favoriteKeywordsPlaceholder")}
              placeholderTextColor={colors.mutedText}
              style={[styles.input, styles.keywordInput, { backgroundColor: colors.secondarySurface, color: colors.text }]}
            />
            <Pressable
              style={[styles.primaryButton, styles.keywordButton, { backgroundColor: colors.primary }]}
              onPress={async () => {
                await addFavoriteLotKeyword(nextKeyword);
                setNextKeyword("");
              }}
            >
              <Text style={styles.primaryButtonText}>{t("add")}</Text>
            </Pressable>
          </View>
          {favoriteLotKeywords.length ? (
            <View style={styles.keywordList}>
              {favoriteLotKeywords.map((keyword) => (
                <View key={keyword.id} style={[styles.keywordChip, { backgroundColor: colors.secondarySurface }]}>
                  <Text style={[styles.keywordChipText, { color: colors.text }]}>{keyword.value}</Text>
                  <Pressable onPress={() => removeFavoriteLotKeyword(keyword.id)}>
                    <Text style={[styles.keywordRemoveText, { color: colors.primary }]}>{t("remove")}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.helper, { color: colors.mutedText }]}>{t("favoriteKeywordsEmpty")}</Text>
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{t("orders")}</Text>
          <Text style={[styles.profileLabel, { color: colors.mutedText }]}>{t("ordersWonTitle")}</Text>
          {wonOrders.length ? (
            wonOrders.map((order) => (
              <View key={order.id} style={styles.orderRow}>
                <Text style={[styles.profileValue, { color: colors.text }]}>{order.showTitle}</Text>
                <Text style={[styles.helper, { color: colors.mutedText }]}>
                  {(order.itemTitles ?? []).join(", ") || "—"}
                </Text>
                <Text style={[styles.helper, { color: colors.mutedText }]}>
                  {order.totalLabel}
                  {order.shippingLabel ? ` · ${t("shipping")}: ${order.shippingLabel}` : ""}
                </Text>
              </View>
            ))
          ) : (
            <Text style={[styles.helper, { color: colors.mutedText }]}>{t("ordersWonEmpty")}</Text>
          )}

          <Text style={[styles.profileLabel, { color: colors.mutedText }]}>{t("ordersSoldTitle")}</Text>
          {soldOrders.length ? (
            soldOrders.map((order) => (
              <View key={order.id} style={styles.orderRow}>
                <Text style={[styles.profileValue, { color: colors.text }]}>{order.showTitle}</Text>
                <Text style={[styles.helper, { color: colors.mutedText }]}>
                  {(order.itemTitles ?? []).join(", ") || "—"}
                </Text>
                <Text style={[styles.helper, { color: colors.mutedText }]}>
                  {order.totalLabel}
                  {order.trackingNumber ? ` · ${t("trackingNumber")}: ${order.trackingNumber}` : ""}
                </Text>
              </View>
            ))
          ) : (
            <Text style={[styles.helper, { color: colors.mutedText }]}>{t("ordersSoldEmpty")}</Text>
          )}
        </View>

        <Pressable style={[styles.signOutButton, { borderColor: colors.border }]} onPress={signOut}>
          <Text style={[styles.signOutText, { color: colors.text }]}>{t("signOut")}</Text>
        </Pressable>

        <Pressable style={styles.deleteAccountButton} onPress={handleDeleteAccount} disabled={deletingAccount}>
          <Text style={styles.deleteAccountText}>{deletingAccount ? t("deleteAccountDeleting") : t("deleteAccountAction")}</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={showDeletePasswordModal} transparent animationType="fade" onRequestClose={() => setShowDeletePasswordModal(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t("deleteAccountTitle")}</Text>
            <Text style={[styles.modalBody, { color: colors.mutedText }]}>{t("deleteAccountPasswordBody")}</Text>
            <TextInput
              value={deletePassword}
              onChangeText={setDeletePassword}
              placeholder={t("password")}
              placeholderTextColor={colors.mutedText}
              secureTextEntry
              style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
            />
            <View style={styles.actionRow}>
              <Pressable
                style={[styles.secondaryButton, { borderColor: colors.border, backgroundColor: colors.secondarySurface }]}
                onPress={() => {
                  setShowDeletePasswordModal(false);
                  setDeletePassword("");
                }}
                disabled={deletingAccount}
              >
                <Text style={[styles.secondaryButtonText, { color: colors.text }]}>{t("cancel")}</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryButton, { backgroundColor: "#FF8FB0", opacity: deletingAccount ? 0.7 : 1 }]}
                onPress={confirmDeleteWithPassword}
                disabled={deletingAccount || !deletePassword.trim()}
              >
                <Text style={styles.primaryButtonText}>{deletingAccount ? t("deleteAccountDeleting") : t("deleteAccountAction")}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 140
  },
  hero: {
    borderRadius: 28,
    padding: 18,
    gap: 12
  },
  heroEyebrow: {
    color: "#EAD7FF",
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "#F0E7FF",
    fontSize: 16,
    lineHeight: 22
  },
  heroSellerName: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900"
  },
  heroSellerMeta: {
    color: "#F0E7FF",
    fontSize: 14
  },
  card: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 14
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  languageRow: {
    flexDirection: "row",
    gap: 12
  },
  languagePill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center"
  },
  languageText: {
    fontSize: 16,
    fontWeight: "900"
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  headerActionText: {
    fontSize: 16,
    fontWeight: "800"
  },
  profileRow: {
    gap: 8
  },
  profileLabel: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.6
  },
  profileValue: {
    fontSize: 18,
    fontWeight: "700"
  },
  input: {
    minHeight: 52,
    borderRadius: 18,
    paddingHorizontal: 16,
    fontSize: 16
  },
  keywordInput: {
    flex: 1
  },
  keywordButton: {
    flex: 0,
    minWidth: 92,
    paddingHorizontal: 18
  },
  helper: {
    fontSize: 16,
    lineHeight: 22
  },
  legalLink: {
    fontSize: 16,
    fontWeight: "700"
  },
  actionRow: {
    flexDirection: "row",
    gap: 12
  },
  secondaryButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: "800"
  },
  primaryButton: {
    flex: 1,
    minHeight: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryButtonText: {
    color: "#07101F",
    fontSize: 16,
    fontWeight: "900"
  },
  keywordList: {
    gap: 10
  },
  keywordChip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12
  },
  keywordChipText: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1
  },
  keywordRemoveText: {
    fontSize: 13,
    fontWeight: "800"
  },
  orderRow: {
    gap: 6,
    paddingTop: 4,
    paddingBottom: 8
  },
  signOutButton: {
    minHeight: 44,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4
  },
  deleteAccountButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    marginBottom: 28
  },
  deleteAccountText: {
    color: "#FF8FB0",
    fontSize: 14,
    fontWeight: "800"
  },
  modalBackdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(6,4,14,0.6)",
    padding: 20
  },
  modalCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900"
  },
  modalBody: {
    fontSize: 15,
    lineHeight: 22
  },
  signOutText: {
    fontSize: 14,
    fontWeight: "800"
  }
});
