import * as Notifications from "expo-notifications";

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
  lotTitle: string;
  showId: string;
  showTitle: string;
}) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "BidWave lot match",
      body: `"${input.lotTitle}" matches your keyword "${input.keyword}".`,
      sound: "default",
      data: {
        showId: input.showId,
        showTitle: input.showTitle,
        keyword: input.keyword,
        kind: "favorite-keyword"
      }
    },
    trigger: null
  });
}
