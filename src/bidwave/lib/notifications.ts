import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

import { LiveShow } from "../types";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false
  })
});

export async function ensureNotificationPermission() {
  const existing = await Notifications.getPermissionsAsync();
  if (existing.granted || existing.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted || requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

export async function getExpoPushToken() {
  const granted = await ensureNotificationPermission();
  if (!granted) {
    return null;
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    undefined;

  if (!projectId) {
    return null;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch {
    return null;
  }
}

export async function scheduleShowReminderNotification(show: LiveShow) {
  if (!show.scheduledForIso) {
    throw new Error("Missing scheduled start time");
  }

  const startsAt = new Date(show.scheduledForIso).getTime();
  const reminderAt = startsAt - 5 * 60 * 1000;
  const nextTriggerAt = Math.max(reminderAt, Date.now() + 5000);

  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: "BidWave reminder",
      body: `${show.title} starts in 5 minutes.`,
      sound: "default",
      data: {
        showId: show.id,
        kind: "scheduled-reminder"
      }
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(nextTriggerAt)
    }
  });

  return {
    notificationId,
    triggerAtIso: new Date(nextTriggerAt).toISOString()
  };
}

export async function cancelScheduledNotification(notificationId: string) {
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}

export async function sendShowLiveNowNotification(show: LiveShow) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "BidWave live now",
      body: `${show.title} is live now.`,
      sound: "default",
      data: {
        showId: show.id,
        kind: "live-now"
      }
    },
    trigger: null
  });
}

export async function sendFavoriteKeywordNotification(input: {
  keyword: string;
  itemTitle: string;
  sellerName: string;
  kind: "scheduled_lot" | "buy_now_product";
  showId?: string;
  showTitle?: string;
  productId?: string;
}) {
  const body =
    input.kind === "buy_now_product"
      ? `${input.sellerName} is selling ${input.itemTitle}.`
      : `${input.sellerName} will auction ${input.itemTitle}.`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: input.sellerName,
      body,
      sound: "default",
      data: {
        showId: input.showId,
        showTitle: input.showTitle,
        sellerName: input.sellerName,
        productId: input.productId,
        keyword: input.keyword,
        kind: input.kind === "buy_now_product" ? "favorite-keyword-buy-now" : "favorite-keyword"
      }
    },
    trigger: null
  });
}

export async function sendDirectMessageNotification(input: {
  senderName: string;
  text: string;
  counterpartName: string;
}) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: input.senderName,
      body: input.text,
      sound: "default",
      data: {
        kind: "direct-message",
        counterpartName: input.counterpartName
      }
    },
    trigger: null
  });
}
