import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";

import { useAuth } from "../context/AuthContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList, TabParamList } from "../types";
import { AccountScreen } from "../screens/AccountScreen";
import { AnalysisScreen } from "../screens/AnalysisScreen";
import { FavoritesScreen } from "../screens/FavoritesScreen";
import { HistoryScreen } from "../screens/HistoryScreen";
import { HomeScreen } from "../screens/HomeScreen";
import { PremiumScreen } from "../screens/PremiumScreen";
import { ScanProductScreen } from "../screens/ScanProductScreen";
import { SignInScreen } from "../screens/SignInScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const MainTabs = () => {
  const { colors, isDark } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedText,
        tabBarIcon: ({ color, size }) => {
          const iconName =
            route.name === "Home"
              ? "home"
              : route.name === "History"
                ? "clock"
                : route.name === "Favorites"
                  ? "heart"
                  : "user";

          return <Feather name={iconName} color={color} size={size} />;
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: isDark ? "600" : "500",
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Favorites" component={FavoritesScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
};

export const AppNavigator = () => {
  const { user, bootstrapping } = useAuth();
  const { colors } = useTheme();

  if (bootstrapping) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
          gap: 16,
        }}
      >
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={{ color: colors.mutedText }}>Loading Resell Scanner...</Text>
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {!user ? (
        <Stack.Screen name="Auth" component={SignInScreen} />
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="ScanProduct" component={ScanProductScreen} />
          <Stack.Screen name="Analysis" component={AnalysisScreen} />
          <Stack.Screen name="Premium" component={PremiumScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};
