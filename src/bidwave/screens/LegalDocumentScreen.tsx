import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { Screen } from "../components/Screen";
import { legalDocuments } from "../data/legalDocuments";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

export const LegalDocumentScreen = () => {
  const { colors } = useTheme();
  const { t } = useApp();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "LegalDocument">>();
  const document = legalDocuments[route.params.document];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.header, { borderColor: colors.border, backgroundColor: colors.surface }]}>
          <Pressable style={styles.backRow} onPress={() => navigation.goBack()}>
            <Feather name="chevron-left" size={18} color={colors.text} />
            <Text style={[styles.backText, { color: colors.text }]}>{t("cancel")}</Text>
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>{document.title}</Text>
          <Text style={[styles.subtitle, { color: colors.mutedText }]}>{document.subtitle}</Text>
          <Text style={[styles.version, { color: colors.mutedText }]}>{document.version}</Text>
        </View>

        {document.sections.map((section) => (
          <View key={section.title} style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
            {section.body.map((paragraph) => (
              <Text key={paragraph} style={[styles.body, { color: colors.mutedText }]}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 80
  },
  header: {
    borderWidth: 1,
    borderRadius: 28,
    padding: 20,
    gap: 10
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start"
  },
  backText: {
    fontSize: 15,
    fontWeight: "700"
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "900"
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22
  },
  version: {
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 10
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800"
  },
  body: {
    fontSize: 15,
    lineHeight: 23
  }
});
