import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { consumePendingShowId, navigationRef } from "./navigationRef";
import { AccountScreen } from "../screens/AccountScreen";
import { BidReadinessScreen } from "../screens/BidReadinessScreen";
import { DiscoverScreen } from "../screens/DiscoverScreen";
import { LiveShowScreen } from "../screens/LiveShowScreen";
import { LegalDocumentScreen } from "../screens/LegalDocumentScreen";
import { SellScreen } from "../screens/SellScreen";
import { SellerReadinessScreen } from "../screens/SellerReadinessScreen";
import { SignInScreen } from "../screens/SignInScreen";
import { ShowSetupScreen } from "../screens/ShowSetupScreen";
import { StreamScreen } from "../screens/StreamScreen";
import { RootStackParamList, TabParamList } from "../types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

const CollapsibleTabBar = ({ state, descriptors, navigation }: any) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [expanded, setExpanded] = React.useState(true);

  const visibleRoutes = state.routes.filter((route: { name: string }) => route.name !== "Account");

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarWrap,
        {
          bottom: Math.max(insets.bottom, 10) + 6
        }
      ]}
    >
      <View
        style={[
          styles.tabBarShell,
          {
            backgroundColor: "rgba(10,8,20,0.92)",
            borderTopColor: "rgba(255,255,255,0.08)"
          }
        ]}
      >
        {expanded ? (
          <View style={styles.tabItemsRow}>
            {visibleRoutes.map((route: { key: string; name: keyof TabParamList }, visibleIndex: number) => {
              const originalIndex = state.routes.findIndex((entry: { key: string }) => entry.key === route.key);
              const { options } = descriptors[route.key];
              const isFocused = state.index === originalIndex;
              const iconName =
                route.name === "Discover"
                  ? "radio"
                  : route.name === "Sell"
                    ? "briefcase"
                    : route.name === "Stream"
                      ? "video"
                      : "user";

              return (
                <Pressable
                  key={route.key}
                  onPress={() => navigation.navigate(route.name)}
                  style={styles.tabItemButton}
                >
                  <Feather
                    name={iconName}
                    color={isFocused ? colors.primary : colors.mutedText}
                    size={20}
                  />
                  <Text
                    style={[
                      styles.tabBarLabel,
                      { color: isFocused ? colors.primary : colors.mutedText }
                    ]}
                  >
                    {typeof options.title === "string" ? options.title : route.name}
                  </Text>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => navigation.navigate("Account")}
              style={styles.tabItemButton}
            >
              <Feather
                name="user"
                color={state.routes[state.index]?.name === "Account" ? colors.primary : colors.mutedText}
                size={20}
              />
              <Text
                style={[
                  styles.tabBarLabel,
                  {
                    color: state.routes[state.index]?.name === "Account" ? colors.primary : colors.mutedText
                  }
                ]}
              >
                {descriptors[state.routes.find((route: { name: string }) => route.name === "Account")?.key]?.options
                  ?.title ?? "Account"}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => setExpanded((current) => !current)}
          style={[
            styles.collapseHandle,
            {
              marginLeft: expanded ? 2 : 0,
              backgroundColor: colors.secondarySurface
            }
          ]}
        >
          <Feather name={expanded ? "chevron-right" : "chevron-left"} color={colors.text} size={18} />
        </Pressable>
      </View>
    </View>
  );
};

const MainTabs = () => {
  const { t } = useApp();
  const { user } = useAuth();
  const pendingHandledRef = React.useRef(false);

  React.useEffect(() => {
    if (!user || pendingHandledRef.current || !navigationRef.isReady()) {
      return;
    }

    const pendingShowId = consumePendingShowId();
    if (pendingShowId) {
      pendingHandledRef.current = true;
      navigationRef.navigate("LiveShow", { showId: pendingShowId });
    }
  }, [user]);

  return (
    <Tab.Navigator
      tabBar={(props) => <CollapsibleTabBar {...props} />}
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: "none"
      })}
    >
      <Tab.Screen name="Discover" component={DiscoverScreen} options={{ title: t("discover") }} />
      <Tab.Screen name="Stream" component={StreamScreen} options={{ title: t("stream") }} />
      <Tab.Screen name="Sell" component={SellScreen} options={{ title: t("sell") }} />
      <Tab.Screen name="Account" component={AccountScreen} options={{ title: t("account") }} />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBarLabel: {
    fontSize: 11,
    fontWeight: "800",
    marginTop: 3
  },
  tabBarWrap: {
    position: "absolute",
    left: 12,
    right: 12
  },
  tabBarShell: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 8,
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14
  },
  tabItemsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center"
  },
  tabItemButton: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center"
  },
  collapseHandle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center"
  }
});

export const AppNavigator = () => {
  const { user, bootstrapping } = useAuth();
  const { colors } = useTheme();
  const { t } = useApp();

  if (bootstrapping) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
          gap: 16
        }}
      >
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={{ color: colors.mutedText }}>{t("appName")}...</Text>
      </View>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!user ? (
        <Stack.Screen name="Auth" component={SignInScreen} />
      ) : (
        <>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="LiveShow" component={LiveShowScreen} />
          <Stack.Screen name="BidReadiness" component={BidReadinessScreen} />
          <Stack.Screen name="SellerReadiness" component={SellerReadinessScreen} />
          <Stack.Screen name="ShowSetup" component={ShowSetupScreen} />
          <Stack.Screen name="LegalDocument" component={LegalDocumentScreen} />
        </>
      )}
    </Stack.Navigator>
  );
};
