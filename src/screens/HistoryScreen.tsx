import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ProductCard, analysisToCard } from "../components/ProductCard";
import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

export const HistoryScreen = () => {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { history } = useApp();

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>Scan history</Text>
        <Text style={[styles.subtitle, { color: colors.mutedText }]}>
          Every analyzed item is saved for quick comparison later.
        </Text>

        <View style={styles.list}>
          {history.length ? (
            history.map((item) => (
              <ProductCard
                key={item.id}
                {...analysisToCard(item)}
                onPress={() => navigation.navigate("Analysis", { analysis: item })}
              />
            ))
          ) : (
            <View style={[styles.emptyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>No scans yet</Text>
              <Text style={[styles.emptySubtitle, { color: colors.mutedText }]}>
                Run your first product analysis from the Home tab.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  list: {
    gap: 12,
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 20,
    gap: 8,
    marginTop: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  emptySubtitle: {
    fontSize: 14,
    lineHeight: 20,
  },
});
