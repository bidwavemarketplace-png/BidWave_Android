import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { Screen } from "../components/Screen";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";

export const SignInScreen = () => {
  const { colors, isDark } = useTheme();
  const { signIn, signUp } = useAuth();
  const [email, setEmail] = useState("demo@resellscanner.app");
  const [password, setPassword] = useState("password123");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    try {
      setSubmitting(true);
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        await signUp(email, password);
      }
    } catch (error) {
      Alert.alert("Auth failed", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <LinearGradient
        colors={isDark ? ["#08111F", "#0E2237", "#133554"] : ["#EAF6FF", "#F8FBFF", "#FFFFFF"]}
        style={styles.hero}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <View style={styles.content}>
            <View style={styles.header}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>Resell Scanner</Text>
              <Text style={[styles.title, { color: colors.text }]}>Spot profitable flips in seconds</Text>
              <Text style={[styles.subtitle, { color: colors.mutedText }]}>
                Search, scan, and save the best resale opportunities with Firebase-backed history.
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {mode === "signin" ? "Welcome back" : "Create account"}
              </Text>

              <TextInput
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="Email"
                placeholderTextColor={colors.mutedText}
                style={[
                  styles.input,
                  { backgroundColor: colors.secondarySurface, color: colors.text },
                ]}
                value={email}
                onChangeText={setEmail}
              />
              <TextInput
                secureTextEntry
                placeholder="Password"
                placeholderTextColor={colors.mutedText}
                style={[
                  styles.input,
                  { backgroundColor: colors.secondarySurface, color: colors.text },
                ]}
                value={password}
                onChangeText={setPassword}
              />

              <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={submit}>
                <Text style={styles.primaryButtonText}>
                  {submitting ? "Please wait..." : mode === "signin" ? "Sign in" : "Create account"}
                </Text>
              </Pressable>

              <Pressable onPress={() => setMode(mode === "signin" ? "signup" : "signin")}>
                <Text style={[styles.switchText, { color: colors.mutedText }]}>
                  {mode === "signin"
                    ? "Need an account? Create one"
                    : "Already have an account? Sign in"}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </LinearGradient>
    </Screen>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flex: 1 },
  content: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 32,
  },
  header: {
    gap: 14,
    marginTop: 36,
  },
  eyebrow: {
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "800",
    maxWidth: 320,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 320,
  },
  card: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 6,
  },
  input: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  switchText: {
    textAlign: "center",
    fontSize: 14,
    marginTop: 8,
  },
});
