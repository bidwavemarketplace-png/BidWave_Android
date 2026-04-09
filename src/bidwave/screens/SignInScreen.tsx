import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import * as WebBrowser from "expo-web-browser";
import * as Google from "expo-auth-session/providers/google";
import Constants from "expo-constants";
import { Feather } from "@expo/vector-icons";

import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { SignUpProfile, useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

WebBrowser.maybeCompleteAuthSession();

type GoogleButtonProps = {
  disabled?: boolean;
  colors: {
    text: string;
    border: string;
    secondarySurface: string;
  };
  label: string;
  onPress: () => void;
};

const GoogleButton = ({ disabled, colors, label, onPress }: GoogleButtonProps) => (
  <Pressable
    style={[styles.socialButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border, opacity: disabled ? 0.6 : 1 }]}
    onPress={onPress}
    disabled={disabled}
  >
    <Feather name="chrome" size={18} color={colors.text} />
    <Text style={[styles.socialButtonText, { color: colors.text }]}>{label}</Text>
  </Pressable>
);

type GoogleAuthButtonProps = {
  colors: GoogleButtonProps["colors"];
  label: string;
  config: {
    iosClientId?: string;
    androidClientId?: string;
    webClientId?: string;
  };
  onAuthError: (message: string) => void;
  onSignIn: (idToken: string | null, accessToken: string | null) => Promise<void>;
};

const GoogleAuthButton = ({ colors, label, config, onAuthError, onSignIn }: GoogleAuthButtonProps) => {
  const [submitting, setSubmitting] = useState(false);
  const [, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    iosClientId: config.iosClientId,
    androidClientId: config.androidClientId,
    webClientId: config.webClientId,
    scopes: ["profile", "email"]
  });

  useEffect(() => {
    if (!googleResponse) {
      return;
    }

    if (googleResponse.type !== "success") {
      setSubmitting(false);
      return;
    }

    const finishGoogleSignIn = async () => {
      try {
        setSubmitting(true);
        await onSignIn(
          googleResponse.authentication?.idToken ?? googleResponse.params?.id_token ?? null,
          googleResponse.authentication?.accessToken ?? null
        );
      } catch (error) {
        onAuthError(error instanceof Error ? error.message : "Google auth failed");
      } finally {
        setSubmitting(false);
      }
    };

    void finishGoogleSignIn();
  }, [googleResponse, onAuthError, onSignIn]);

  const handlePress = async () => {
    try {
      setSubmitting(true);
      const result = await promptGoogleAsync();
      if (result.type !== "success") {
        setSubmitting(false);
      }
    } catch (error) {
      setSubmitting(false);
      onAuthError(error instanceof Error ? error.message : "Google auth failed");
    }
  };

  return <GoogleButton colors={colors} label={submitting ? "..." : label} onPress={handlePress} disabled={submitting} />;
};

export const SignInScreen = () => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { t } = useApp();
  const { signIn, signUp, signInWithGoogle, resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRoleChoice, setShowRoleChoice] = useState(false);
  const googleConfig = useMemo(
    () => ({
      iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
      androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
      webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID
    }),
    []
  );
  const hasGoogleConfig = Boolean(googleConfig.iosClientId || googleConfig.androidClientId || googleConfig.webClientId);

  const registrationProfile: SignUpProfile = {
    username,
    fullName: "",
    dateOfBirth: "",
    addressLine1: "",
    city: "",
    postalCode: "",
    country: "",
    phone: ""
  };

  const submit = async () => {
    try {
      if (mode === "signup" && (!email.trim() || !password.trim() || !username.trim())) {
        Alert.alert(t("missingFieldsTitle"), t("signUpMissingFieldsBody"));
        return;
      }

      setSubmitting(true);
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        await signUp(email, password, registrationProfile);
      }
    } catch (error) {
      Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("authFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleUnavailable = () => Alert.alert(t("authFailed"), t("googleConfigMissing"));
  const handleGoogleError = (message: string) => Alert.alert(t("authFailed"), message);
  const handleRoleChoice = (choice: "buyer" | "seller" | "both" | "neither") => {
    setShowRoleChoice(false);

    if (choice === "buyer") {
      navigation.navigate("BidReadiness", { nextStep: "done" });
      return;
    }

    if (choice === "seller") {
      navigation.navigate("SellerReadiness", { nextStep: "done" });
      return;
    }

    if (choice === "both") {
      navigation.navigate("SellerReadiness", { nextStep: "bid" });
    }
  };
  const handlePasswordReset = async () => {
    if (!email.trim()) {
      Alert.alert(t("authFailed"), t("resetPasswordNeedsEmail"));
      return;
    }

    try {
      await resetPassword(email.trim());
      Alert.alert(t("resetPasswordSent"), t("resetPasswordSentBody"));
    } catch (error) {
      Alert.alert(t("authFailed"), error instanceof Error ? error.message : t("authFailed"));
    }
  };

  const devBuildLabel = Constants.executionEnvironment === "storeClient" ? t("authProviderNeedsBuild") : null;

  return (
    <Screen avoidKeyboard={false}>
      <LinearGradient
        colors={isDark ? ["#080512", "#161028", "#25164A"] : ["#0B0717", "#17112B", "#241447"]}
        style={styles.hero}
      >
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={24} style={styles.flex}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>{t("authEyebrow")}</Text>
              <Text style={[styles.title, { color: colors.text }]}>{t("authTitle")}</Text>
              <Text style={[styles.subtitle, { color: colors.mutedText }]}>{t("authSubtitle")}</Text>
              <View
                style={[
                  styles.liveBadge,
                  { backgroundColor: "rgba(30,216,255,0.12)", borderColor: "rgba(98,244,234,0.35)" }
                ]}
              >
                <Text style={[styles.liveBadgeText, { color: colors.text }]}>{t("authLiveBadge")}</Text>
              </View>
              {devBuildLabel ? <Text style={[styles.helperText, { color: colors.mutedText }]}>{devBuildLabel}</Text> : null}
            </View>

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.socialRow}>
                {hasGoogleConfig ? (
                  <GoogleAuthButton
                    colors={{
                      text: colors.text,
                      border: colors.border,
                      secondarySurface: colors.secondarySurface
                    }}
                    label={t("continueGoogle")}
                    config={googleConfig}
                    onAuthError={handleGoogleError}
                    onSignIn={async (idToken, accessToken) => {
                      await signInWithGoogle(idToken, accessToken);
                      setShowRoleChoice(true);
                    }}
                  />
                ) : (
                  <GoogleButton
                    colors={{
                      text: colors.text,
                      border: colors.border,
                      secondarySurface: colors.secondarySurface
                    }}
                    label={t("continueGoogle")}
                    onPress={handleGoogleUnavailable}
                  />
                )}
              </View>

              <View style={styles.separatorRow}>
                <View style={[styles.separatorLine, { backgroundColor: colors.border }]} />
                <Text style={[styles.separatorText, { color: colors.mutedText }]}>{t("orEmail")}</Text>
                <View style={[styles.separatorLine, { backgroundColor: colors.border }]} />
              </View>

              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder={t("email")}
                placeholderTextColor={colors.mutedText}
                style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
                value={email}
                onChangeText={setEmail}
              />
              <View style={[styles.passwordRow, { backgroundColor: colors.secondarySurface }]}>
                <TextInput
                  placeholder={t("password")}
                  placeholderTextColor={colors.mutedText}
                  style={[styles.input, styles.passwordInput, { color: colors.text }]}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                />
                <Pressable style={styles.passwordToggle} onPress={() => setShowPassword((current) => !current)}>
                  <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={colors.mutedText} />
                </Pressable>
              </View>

              {mode === "signup" ? (
                <>
                  <Text style={[styles.sectionLabel, { color: colors.text }]}>{t("signUpPersonalDetails")}</Text>
                  <TextInput
                    autoCapitalize="none"
                    placeholder={t("username")}
                    placeholderTextColor={colors.mutedText}
                    style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
                    value={username}
                    onChangeText={setUsername}
                  />
                  <Text style={[styles.helperText, { color: colors.mutedText }]}>
                    {t("signUpMissingFieldsBody")}
                  </Text>
                </>
              ) : null}

              {mode === "signin" ? (
                <Pressable onPress={handlePasswordReset}>
                  <Text style={[styles.secondaryActionText, { color: colors.primary }]}>{t("forgotPassword")}</Text>
                </Pressable>
              ) : null}

              <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={submit}>
                <Text style={styles.primaryButtonText}>
                  {submitting ? t("pleaseWait") : mode === "signin" ? t("signIn") : t("createAccount")}
                </Text>
              </Pressable>

              <Pressable onPress={() => setMode(mode === "signin" ? "signup" : "signin")}>
                <Text style={[styles.switchText, { color: colors.mutedText }]}>
                  {mode === "signin" ? t("createAccount") : t("signIn")}
                </Text>
              </Pressable>

              <Text style={[styles.legalCopy, { color: colors.mutedText }]}>{t("legalAuthNotice")}</Text>
              <View style={styles.legalRow}>
                <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "terms" })}>
                  <Text style={[styles.legalLink, { color: colors.primary }]}>{t("legalTerms")}</Text>
                </Pressable>
                <Text style={[styles.legalDivider, { color: colors.mutedText }]}>•</Text>
                <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "privacy" })}>
                  <Text style={[styles.legalLink, { color: colors.primary }]}>{t("legalPrivacy")}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
      <Modal visible={showRoleChoice} transparent animationType="fade" onRequestClose={() => setShowRoleChoice(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>{t("roleChoiceTitle")}</Text>
            <Text style={[styles.helperText, { color: colors.mutedText, maxWidth: undefined }]}>{t("roleChoiceBody")}</Text>
            <View style={styles.socialRow}>
              {[
                ["buyer", t("roleChoiceBuyer")],
                ["seller", t("roleChoiceSeller")],
                ["both", t("roleChoiceBoth")],
                ["neither", t("roleChoiceNeither")]
              ].map(([id, label]) => (
                <Pressable
                  key={id}
                  style={[styles.socialButton, { backgroundColor: colors.secondarySurface, borderColor: colors.border }]}
                  onPress={() => handleRoleChoice(id as "buyer" | "seller" | "both" | "neither")}
                >
                  <Text style={[styles.socialButtonText, { color: colors.text }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 80,
    gap: 24
  },
  header: {
    gap: 14,
    marginTop: 36
  },
  eyebrow: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase"
  },
  title: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "800",
    maxWidth: 320
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 320
  },
  liveBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1
  },
  liveBadgeText: {
    fontSize: 13,
    fontWeight: "700"
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
    maxWidth: 320
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: "800",
    marginTop: 6
  },
  card: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 14,
    shadowColor: "#5C2CFF",
    shadowOpacity: 0.18,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 16 },
    elevation: 8
  },
  socialRow: {
    gap: 12
  },
  socialButton: {
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  socialButtonText: {
    fontSize: 15,
    fontWeight: "800"
  },
  rememberRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4
  },
  rememberText: {
    fontSize: 14,
    fontWeight: "600"
  },
  secondaryActionText: {
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right"
  },
  separatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  separatorLine: {
    flex: 1,
    height: 1
  },
  separatorText: {
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8
  },
  input: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 16
  },
  passwordRow: {
    minHeight: 54,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center"
  },
  passwordInput: {
    flex: 1,
    backgroundColor: "transparent",
    paddingRight: 8
  },
  passwordToggle: {
    minHeight: 54,
    width: 48,
    alignItems: "center",
    justifyContent: "center"
  },
  inputRow: {
    flexDirection: "row",
    gap: 12
  },
  inputHalf: {
    flex: 1
  },
  pickerTrigger: {
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  pickerShell: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden"
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(4, 3, 10, 0.72)",
    justifyContent: "center",
    paddingHorizontal: 20
  },
  modalCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 14
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800"
  },
  modalAction: {
    fontSize: 15,
    fontWeight: "800"
  },
  countryList: {
    gap: 8
  },
  countryOption: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  countryOptionText: {
    fontSize: 15,
    fontWeight: "600"
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    shadowColor: "#14C9FF",
    shadowOpacity: 0.22,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700"
  },
  switchText: {
    textAlign: "center",
    fontSize: 14,
    marginTop: 8
  },
  legalCopy: {
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4
  },
  legalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  legalLink: {
    fontSize: 14,
    fontWeight: "700"
  },
  legalDivider: {
    fontSize: 12
  }
});
