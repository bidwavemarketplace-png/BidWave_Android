import React, { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Camera } from "expo-camera";

import { useTheme } from "../hooks/useTheme";
import { ensureLiveKitGlobals, isExpoGo } from "../lib/streaming";

type LiveKitStageProps = {
  role: "host" | "viewer";
  serverUrl: string;
  token: string;
  title: string;
  subtitle: string;
  connectLabel: string;
  disconnectLabel: string;
  switchCameraLabel?: string;
  emptyTitle: string;
  emptyBody: string;
  devBuildTitle: string;
  devBuildBody: string;
  variant?: "card" | "immersive";
  overlay?: ReactNode;
  videoHeight?: number;
  autoConnect?: boolean;
  hideControls?: boolean;
  onBeforeConnect?: () => Promise<void> | void;
  onConnected?: () => void;
  audioMuted?: boolean;
  overlayPointerEvents?: "auto" | "none" | "box-none" | "box-only";
  fullBleed?: boolean;
};

const VideoRoom = ({
  role,
  serverUrl,
  token,
  switchCameraLabel,
  variant = "card",
  overlay,
  videoHeight = 260,
  overlayPointerEvents = "none",
  audioMuted = false,
  fullBleed = false
}: {
  role: "host" | "viewer";
  serverUrl: string;
  token: string;
  switchCameraLabel?: string;
  variant?: "card" | "immersive";
  overlay?: ReactNode;
  videoHeight?: number;
  overlayPointerEvents?: "auto" | "none" | "box-none" | "box-only";
  audioMuted?: boolean;
  fullBleed?: boolean;
}) => {
  const liveKit = require("@livekit/react-native");
  const { Track } = require("livekit-client");
  const { useConnectionState, useLocalParticipant, useTracks, VideoTrack, VideoView, isTrackReference } = liveKit;

  const connectionState = useConnectionState();
  const { localParticipant } = useLocalParticipant();
  const tracks = useTracks([Track.Source.Camera, Track.Source.Microphone]);
  const localCameraPublication = Array.from(localParticipant?.videoTrackPublications?.values?.() ?? []).find(
    (item: any) => item?.source === Track.Source.Camera
  ) as any;
  const localVideoTrack = localCameraPublication?.track;
  const remoteAudioTrack = tracks.find((trackRef: any) => {
    if (!isTrackReference(trackRef)) {
      return false;
    }

    const isLocal = Boolean(trackRef.participant?.isLocal);
    return !isLocal && trackRef.publication?.source === Track.Source.Microphone;
  })?.publication?.track as { setVolume?: (volume: number) => void } | undefined;
  const resolvedVideoStyle = StyleSheet.flatten([
    styles.videoTrack,
    { height: videoHeight },
    fullBleed ? styles.videoTrackFullBleed : null
  ]);
  const primaryTrack = tracks.find((trackRef: any) => {
    if (!isTrackReference(trackRef)) {
      return false;
    }

    const isLocal = Boolean(trackRef.participant?.isLocal);
    return role === "host" ? isLocal : !isLocal;
  });

  const flipCamera = async () => {
    if (role !== "host") {
      return;
    }

    const publication = Array.from(localParticipant?.videoTrackPublications?.values?.() ?? []).find(
      (item: any) => item?.source === Track.Source.Camera
    ) as any;
    const videoTrack = publication?.track as
      | {
          restartTrack?: (options?: { facingMode?: "user" | "environment" }) => Promise<void>;
          mediaStreamTrack?: {
            getSettings?: () => { facingMode?: string };
            _switchCamera?: () => void;
          };
        }
      | undefined;

    const currentFacing = videoTrack?.mediaStreamTrack?.getSettings?.()?.facingMode;
    const nextFacing = currentFacing === "environment" ? "user" : "environment";

    if (videoTrack?.restartTrack) {
      await videoTrack.restartTrack({ facingMode: nextFacing });
      return;
    }

    videoTrack?.mediaStreamTrack?._switchCamera?.();
  };

  useEffect(() => {
    if (role !== "viewer" || !remoteAudioTrack?.setVolume) {
      return;
    }

    remoteAudioTrack.setVolume(audioMuted ? 0 : 1);
  }, [audioMuted, remoteAudioTrack, role]);

  useEffect(() => {
    let cancelled = false;

    const ensurePublished = async () => {
      if (role !== "host" || !localParticipant) {
        return;
      }

      try {
        await localParticipant.setCameraEnabled?.(true);
        await localParticipant.setMicrophoneEnabled?.(true);
      } catch (error) {
        if (!cancelled) {
          console.warn("LiveKit publish failed", error);
        }
      }
    };

    ensurePublished();

    return () => {
      cancelled = true;
    };
  }, [localParticipant, role]);

  return (
    <View style={variant === "immersive" ? styles.immersiveShell : styles.videoShell}>
      {variant !== "immersive" ? (
        <View style={styles.videoStatusRow}>
          <Text style={styles.videoStatusText}>{String(connectionState)}</Text>
          <Text style={styles.videoStatusText}>{serverUrl.replace(/^wss?:\/\//, "")}</Text>
        </View>
      ) : null}
      {role === "host" && variant !== "immersive" ? (
        <View style={styles.hostToolsRow}>
          <Pressable style={styles.cameraSwitchButton} onPress={flipCamera}>
            <Feather name="refresh-cw" size={15} color="#F5FBFF" />
            <Text style={styles.cameraSwitchText}>{switchCameraLabel ?? "Switch camera"}</Text>
          </Pressable>
        </View>
      ) : null}
      <View
        style={[
          styles.videoFrame,
          variant === "immersive" ? styles.videoFrameImmersive : null,
          fullBleed ? styles.videoFrameFullBleed : null
        ]}
      >
        {role === "host" && localVideoTrack ? (
          <VideoView videoTrack={localVideoTrack} style={resolvedVideoStyle} mirror={false} />
        ) : primaryTrack ? (
          <VideoTrack
            trackRef={primaryTrack}
            style={resolvedVideoStyle}
            objectFit="cover"
            mirror={false}
          />
        ) : (
          <View
            style={[
              styles.videoPlaceholder,
              { minHeight: videoHeight },
              fullBleed ? styles.videoPlaceholderFullBleed : null
            ]}
          >
            <Text style={styles.videoPlaceholderTitle}>
              {role === "host" ? "Connecting camera preview" : "Waiting for host video"}
            </Text>
            <Text style={styles.videoPlaceholderBody}>
              {role === "host"
                ? "Your camera will appear here once the stream server connects and the camera starts publishing."
                : "Join the same room from the host phone and the live video will appear here."}
            </Text>
          </View>
        )}
        {overlay ? (
          <View pointerEvents={overlayPointerEvents} style={styles.overlayLayer}>
            {overlay}
          </View>
        ) : null}
      </View>
      {variant !== "immersive" ? (
        <Text style={styles.videoTokenNote}>{token.slice(0, 24)}...</Text>
      ) : null}
      {role === "host" && variant === "immersive" ? (
        <View style={styles.immersiveHostTools}>
          <Pressable style={styles.cameraSwitchButton} onPress={flipCamera}>
            <Feather name="refresh-cw" size={15} color="#F5FBFF" />
            <Text style={styles.cameraSwitchText}>{switchCameraLabel ?? "Switch camera"}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

const LiveKitStageComponent = ({
  role,
  serverUrl,
  token,
  title,
  subtitle,
  connectLabel,
  disconnectLabel,
  switchCameraLabel,
  emptyTitle,
  emptyBody,
  devBuildTitle,
  devBuildBody,
  variant = "card",
  overlay,
  videoHeight,
  autoConnect = false,
  hideControls = false,
  onBeforeConnect,
  onConnected,
  audioMuted = false,
  overlayPointerEvents = "none",
  fullBleed = false
}: LiveKitStageProps) => {
  const { colors } = useTheme();
  const [connected, setConnected] = useState(false);
  const [audioReady, setAudioReady] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [cameraPermissionState, setCameraPermissionState] = useState<string>("unknown");
  const [microphonePermissionState, setMicrophonePermissionState] = useState<string>("unknown");
  const onConnectedRef = useRef(onConnected);
  const hasNotifiedConnectedRef = useRef(false);

  const liveKit = useMemo(() => {
    if (isExpoGo) {
      return null;
    }

    ensureLiveKitGlobals();
    return require("@livekit/react-native");
  }, []);

  useEffect(() => {
    onConnectedRef.current = onConnected;
  }, [onConnected]);

  useEffect(() => {
    setConnected(false);
    setAudioReady(false);
    setAudioError(null);
    hasNotifiedConnectedRef.current = false;
  }, [role, serverUrl, token]);

  const visibleError =
    audioError &&
    (
      audioError.includes("signal connection") ||
      audioError.includes("Network request failed") ||
      audioError.includes("failed to publish track") ||
      audioError.includes("insufficient permissions")
    )
      ? null
      : audioError;

  useEffect(() => {
    return () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    if (!autoConnect || connected || !serverUrl.trim() || !token.trim()) {
      return;
    }

    if (role === "host") {
      return;
    }

    setConnected(true);
  }, [autoConnect, connected, role, serverUrl, token]);

  useEffect(() => {
    if (!connected || !liveKit) {
      return;
    }

    let mounted = true;

    const syncAudioSession = async () => {
      try {
        if (role === "viewer") {
          await liveKit.AudioSession.configureAudio?.({
            android: {
              audioTypeOptions: liveKit.AndroidAudioTypePresets?.media
            }
          });
          const applePlaybackConfig =
            liveKit.getDefaultAppleAudioConfigurationForMode?.("media") ?? {
              audioCategory: "playback",
              audioCategoryOptions: ["mixWithOthers"]
            };
          await liveKit.AudioSession.setAppleAudioConfiguration?.(applePlaybackConfig);
        }
        await liveKit.AudioSession.startAudioSession();
        if (mounted) {
          setAudioReady(true);
          setAudioError(null);
          if (!hasNotifiedConnectedRef.current) {
            hasNotifiedConnectedRef.current = true;
            onConnectedRef.current?.();
          }
        }
      } catch (error) {
        if (mounted) {
          setAudioReady(false);
          setAudioError(error instanceof Error ? error.message : "Audio session failed");
        }
      }
    };

    syncAudioSession();

    return () => {
      mounted = false;
      liveKit.AudioSession.stopAudioSession().catch(() => undefined);
    };
  }, [connected, liveKit, role]);

  if (isExpoGo) {
    return (
      <View
        style={[
          variant === "immersive" ? styles.immersiveFallback : styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border }
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>{devBuildTitle}</Text>
        <Text style={[styles.body, { color: colors.mutedText }]}>{devBuildBody}</Text>
      </View>
    );
  }

  if (!serverUrl.trim() || !token.trim()) {
    return (
      <View
        style={[
          variant === "immersive" ? styles.immersiveFallback : styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border }
        ]}
      >
        <Text style={[styles.title, { color: colors.text }]}>{emptyTitle}</Text>
        <Text style={[styles.body, { color: colors.mutedText }]}>{emptyBody}</Text>
      </View>
    );
  }

  const Room = liveKit.LiveKitRoom;

  const toggleConnection = async () => {
    if (connected) {
      setConnected(false);
      return;
    }

    if (role === "host") {
      try {
        await onBeforeConnect?.();
      } catch (error) {
        setAudioError(error instanceof Error ? error.message : "Unable to prepare live stream.");
        return;
      }
      const initialCameraPermission = await Camera.getCameraPermissionsAsync();
      const initialMicrophonePermission = await Camera.getMicrophonePermissionsAsync();
      setCameraPermissionState(initialCameraPermission.status);
      setMicrophonePermissionState(initialMicrophonePermission.status);

      const cameraPermission =
        initialCameraPermission.granted ? initialCameraPermission : await Camera.requestCameraPermissionsAsync();
      const microphonePermission =
        initialMicrophonePermission.granted
          ? initialMicrophonePermission
          : await Camera.requestMicrophonePermissionsAsync();

      setCameraPermissionState(cameraPermission.status);
      setMicrophonePermissionState(microphonePermission.status);

      if (!cameraPermission.granted || !microphonePermission.granted) {
        setAudioError("Camera or microphone permission was denied.");
        return;
      }
    }

    setConnected(true);
  };

  return (
    <View
      style={[
        variant === "immersive" ? styles.immersiveContainer : styles.card,
        variant === "immersive"
          ? null
          : { backgroundColor: colors.surface, borderColor: colors.border }
      ]}
    >
      {variant !== "immersive" ? (
        <View style={styles.header}>
          <View style={styles.copy}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.body, { color: colors.mutedText }]}>{subtitle}</Text>
          </View>
          {!hideControls ? (
            <Pressable
              style={[styles.button, { backgroundColor: connected ? colors.warning : colors.primary }]}
              onPress={toggleConnection}
            >
              <Text style={styles.buttonText}>{connected ? disconnectLabel : connectLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : !hideControls ? (
        <View style={styles.immersiveControls}>
          <View style={styles.immersiveTitleWrap}>
            <Text style={styles.immersiveTitle}>{title}</Text>
            <Text style={styles.immersiveSubtitle}>{subtitle}</Text>
          </View>
          <Pressable
            style={[styles.button, { backgroundColor: connected ? colors.warning : colors.primary }]}
            onPress={toggleConnection}
          >
            <Text style={styles.buttonText}>{connected ? disconnectLabel : connectLabel}</Text>
          </Pressable>
        </View>
      ) : null}

      {!connected ? (
        <View
          style={[
            styles.videoPlaceholder,
            variant === "immersive" ? styles.videoPlaceholderImmersive : null,
            videoHeight ? { minHeight: videoHeight } : null
          ]}
        >
          <Text style={styles.videoPlaceholderTitle}>
            {role === "host" ? "Host preview is idle" : "Viewer player is idle"}
          </Text>
          <Text style={styles.videoPlaceholderBody}>
            {role === "host"
              ? "Tap connect and your host camera will publish into the room."
              : "Tap connect and this room will start listening for the host stream."}
          </Text>
        </View>
      ) : (
        <Room
          serverUrl={serverUrl}
          token={token}
          connect={connected}
          audio={role === "viewer"}
          video={role === "host"}
          onConnected={() => setAudioError(null)}
          onError={(error: Error) => setAudioError(error.message)}
          onMediaDeviceFailure={(failure: unknown) => setAudioError(failure ? String(failure) : "Media device failure")}
        >
          {!audioReady ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.primary} />
              <Text style={[styles.body, { color: colors.mutedText }]}>Preparing audio session...</Text>
            </View>
          ) : (
            <VideoRoom
              role={role}
              serverUrl={serverUrl}
              token={token}
              switchCameraLabel={switchCameraLabel}
              variant={variant}
              overlay={overlay}
              videoHeight={videoHeight}
              overlayPointerEvents={overlayPointerEvents}
              audioMuted={audioMuted}
              fullBleed={fullBleed}
            />
          )}
        </Room>
      )}

      {visibleError ? <Text style={[styles.error, { color: colors.warning }]}>{visibleError}</Text> : null}
    </View>
  );
};

export const LiveKitStage = React.memo(LiveKitStageComponent);

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
    gap: 12
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "flex-start"
  },
  immersiveControls: {
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 10
  },
  immersiveTitleWrap: {
    width: "100%",
    gap: 3
  },
  immersiveTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900"
  },
  immersiveSubtitle: {
    color: "#BFD8FF",
    fontSize: 12,
    fontWeight: "700"
  },
  copy: {
    flex: 1,
    gap: 4
  },
  title: {
    fontSize: 18,
    fontWeight: "900"
  },
  body: {
    fontSize: 13,
    lineHeight: 19
  },
  button: {
    minHeight: 42,
    minWidth: 0,
    maxWidth: "100%",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    alignSelf: "flex-start",
    flexShrink: 1
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "900"
  },
  loading: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  videoShell: {
    gap: 10
  },
  immersiveShell: {
    gap: 10
  },
  videoStatusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10
  },
  hostToolsRow: {
    flexDirection: "row",
    justifyContent: "flex-end"
  },
  cameraSwitchButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "rgba(14, 105, 219, 0.28)",
    borderWidth: 1,
    borderColor: "rgba(191,216,255,0.18)"
  },
  cameraSwitchText: {
    color: "#F5FBFF",
    fontSize: 12,
    fontWeight: "800"
  },
  videoStatusText: {
    color: "#BFD8FF",
    fontSize: 11,
    fontWeight: "700"
  },
  videoFrame: {
    position: "relative"
  },
  videoFrameImmersive: {
    borderRadius: 26,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
    backgroundColor: "#05070E"
  },
  videoTrack: {
    width: "100%",
    height: 260,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#05070E"
  },
  videoFrameFullBleed: {
    borderRadius: 0,
    borderWidth: 0
  },
  videoTrackFullBleed: {
    borderRadius: 0
  },
  overlayLayer: {
    ...StyleSheet.absoluteFillObject
  },
  videoPlaceholder: {
    minHeight: 180,
    borderRadius: 20,
    backgroundColor: "#100C1E",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  videoPlaceholderTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center"
  },
  videoPlaceholderBody: {
    color: "#C9D6F5",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center"
  },
  videoPlaceholderImmersive: {
    borderRadius: 26
  },
  videoPlaceholderFullBleed: {
    borderRadius: 0,
    borderWidth: 0
  },
  videoTokenNote: {
    color: "#8C9CC5",
    fontSize: 11,
    fontWeight: "700"
  },
  immersiveContainer: {
    gap: 0
  },
  immersiveFallback: {
    borderWidth: 1,
    borderRadius: 26,
    padding: 18,
    minHeight: 240
  },
  immersiveHostTools: {
    flexDirection: "row",
    justifyContent: "flex-end"
  },
  error: {
    fontSize: 12,
    lineHeight: 18
  },
  debugText: {
    fontSize: 11,
    lineHeight: 16
  }
});
