import Constants from "expo-constants";

let globalsRegistered = false;

export const isExpoGo = Constants.executionEnvironment === "storeClient" || Constants.appOwnership === "expo";

export const ensureLiveKitGlobals = () => {
  if (isExpoGo || globalsRegistered) {
    return;
  }

  const liveKit = require("@livekit/react-native");
  liveKit.registerGlobals();
  globalsRegistered = true;
};
