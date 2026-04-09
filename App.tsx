import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { LogBox } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";

import { AppNavigator } from "./src/bidwave/navigation/AppNavigator";
import { AppProvider } from "./src/bidwave/context/AppContext";
import { AuthProvider } from "./src/bidwave/context/AuthContext";
import { navigationRef, openShowFromNotification } from "./src/bidwave/navigation/navigationRef";

const noisyLiveKitMessages = [
  "cannot send signal request before connected",
  "NegotiationError: negotiation timed out",
  "unable to set offer",
  "Received leave request while trying to (re)connect",
  "Encountered websocket error during connection establishment",
  "Unexpected first message",
  "ConnectionError",
  "InternalError",
  "failed to publish track"
];

LogBox.ignoreLogs(noisyLiveKitMessages);

const consoleGuard = globalThis as typeof globalThis & {
  __bidwaveConsoleFilterInstalled__?: boolean;
};

if (!consoleGuard.__bidwaveConsoleFilterInstalled__) {
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    const message = args
      .map((arg) => {
        if (typeof arg === "string") {
          return arg;
        }
        try {
          return JSON.stringify(arg);
        } catch {
          return String(arg);
        }
      })
      .join(" ");

    if (noisyLiveKitMessages.some((pattern) => message.includes(pattern))) {
      return;
    }

    originalConsoleError(...args);
  };

  consoleGuard.__bidwaveConsoleFilterInstalled__ = true;
}

export default function App() {
  React.useEffect(() => {
    const handleResponse = (response: Notifications.NotificationResponse) => {
      const showId = response.notification.request.content.data?.showId;
      if (typeof showId === "string" && showId.length > 0) {
        openShowFromNotification(showId);
      }
    };

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleResponse(response);
      }
    }).catch(() => undefined);

    const subscription = Notifications.addNotificationResponseReceivedListener(handleResponse);
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AppProvider>
          <NavigationContainer ref={navigationRef}>
            <StatusBar style="auto" />
            <AppNavigator />
          </NavigationContainer>
        </AppProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
