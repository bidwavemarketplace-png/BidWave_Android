import { createNavigationContainerRef } from "@react-navigation/native";

import { RootStackParamList } from "../types";

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

let pendingShowId: string | null = null;

export const openShowFromNotification = (showId: string) => {
  if (navigationRef.isReady()) {
    navigationRef.navigate("LiveShow", { showId });
    return;
  }

  pendingShowId = showId;
};

export const consumePendingShowId = () => {
  const next = pendingShowId;
  pendingShowId = null;
  return next;
};
