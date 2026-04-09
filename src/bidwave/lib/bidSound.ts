type ExpoAvModule = typeof import("expo-av");

export async function playBidSound() {
  try {
    let expoAv: ExpoAvModule;

    try {
      expoAv = require("expo-av");
    } catch {
      return;
    }

    const { Audio } = expoAv;
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      shouldDuckAndroid: false,
      playThroughEarpieceAndroid: false
    });

    const { sound } = await Audio.Sound.createAsync(require("../../../assets/bid-pop.wav"), {
      shouldPlay: true,
      volume: 1
    });

    sound.setOnPlaybackStatusUpdate((status) => {
      if ("didJustFinish" in status && status.didJustFinish) {
        void sound.unloadAsync().catch(() => undefined);
      }
    });
  } catch {
    // Keep bidding responsive even if sound playback fails.
  }
}
