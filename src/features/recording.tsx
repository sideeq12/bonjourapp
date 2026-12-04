import { useFocusEffect } from "@react-navigation/native";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { Alert, AppState, Switch, View } from "react-native";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  AudioModule,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { File } from "expo-file-system";
import * as Crypto from "expo-crypto";
import { T, Card, Button, s, c } from "../ui/theme";
import { useAuth } from "../auth/AuthProvider";
import { accountScope } from "../cloud/scope";
import { signedAudio, uploadRecording } from "../cloud/repository";
import { message } from "../cloud/client";
export function Playback({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri),
    status = useAudioPlayerStatus(player);
  useFocusEffect(
    useCallback(() => {
      const sub = AppState.addEventListener("change", (state) => {
        if (state !== "active") {
          try {
            player.pause();
          } catch {}
        }
      });
      return () => {
        sub.remove();
        try {
          player.pause();
        } catch {}
      };
    }, [player]),
  );
  return (
    <View style={{ gap: 8 }}>
      {status.error && (
        <T>
          Playback was interrupted or unavailable. Reload the recording and try
          again.
        </T>
      )}
      <Button
        secondary
        title={status.playing ? "Pause playback" : "Play recording"}
        disabled={!status.isLoaded}
        onPress={() => {
          if (status.playing) player.pause();
          else {
            if (status.didJustFinish) void player.seekTo(0);
            player.play();
          }
        }}
      />
    </View>
  );
}
export function PrivatePlayback({ path }: { path: string }) {
  const [uri, setUri] = useState<string | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <Button
        secondary
        title="Load / renew private playback"
        disabled={busy}
        onPress={() => {
          setBusy(true);
          signedAudio(path)
            .then(setUri)
            .catch((e) => setError(message(e)))
            .finally(() => setBusy(false));
        }}
      />
      {uri && <Playback key={uri} uri={uri} />}
      <T style={s.small}>
        {error ||
          "Playback links expire after 60 seconds. Renew the link if playback stops."}
      </T>
    </View>
  );
}
export function Recording({
  taskId,
  targetSeconds = 120,
  onSaved,
  onReviewed,
}: {
  taskId?: string;
  targetSeconds?: number;
  onSaved?: () => void;
  onReviewed?: () => void;
}) {
  const { session } = useAuth();
  const [uri, setUri] = useState<string | null>(null),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [statusText, setStatus] = useState("");
  const focused = useRef(true);
  const alive = useRef(true),
    files = useRef<string[]>([]),
    stopping = useRef(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (e) => {
      if (alive.current && (e.hasError || e.mediaServicesDidReset)) {
        setStatus("Recording interrupted. Please record a new response.");
        setBusy(false);
        void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      }
    }),
    state = useAudioRecorderState(recorder, 250);
  const remove = (path: string) => {
    try {
      const file = new File(path);
      if (file.exists) file.delete();
    } catch {}
  };
  const stop = async () => {
    if (stopping.current) return;
    stopping.current = true;
    try {
      await recorder.stop();
      if (alive.current && recorder.uri) {
        files.current.push(recorder.uri);
        setUri(recorder.uri);
        setConsent(false);
        setStatus("Ready for playback and self-review.");
      }
    } catch {
      if (alive.current)
        setStatus("Recording could not be saved. Please try again.");
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      stopping.current = false;
    }
  };
  useEffect(() => {
    alive.current = true;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active" && recorder.isRecording) void stop();
    });
    return () => {
      alive.current = false;
      sub.remove();
      void (async () => {
        try {
          if (recorder.isRecording) await recorder.stop();
          if (recorder.uri) remove(recorder.uri);
        } catch {}
        files.current.forEach(remove);
        await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      })();
    };
  }, [recorder]);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      return () => {
        focused.current = false;
        void (async () => {
          try {
            if (recorder.isRecording) await stop();
            if (recorder.uri) remove(recorder.uri);
            files.current.forEach(remove);
            if (alive.current) {
              setUri(null);
              setConsent(false);
            }
          } catch {}
        })();
      };
    }, [recorder]),
  );
  const cap = Math.min(600, targetSeconds + 30);
  useEffect(() => {
    if (
      state.isRecording &&
      (state.durationMillis >= cap * 1000 || state.fileSize >= 10 * 1024 * 1024)
    )
      void stop();
  }, [state.durationMillis, state.fileSize, state.isRecording, cap]);
  const start = async () => {
    setBusy(true);
    try {
      const p = await AudioModule.requestRecordingPermissionsAsync();
      if (!alive.current || !focused.current) return;
      if (!p.granted) {
        setStatus(
          "Microphone permission denied. You can enable access in device settings or practice aloud without recording.",
        );
        return;
      }
      if (uri) {
        remove(uri);
        setUri(null);
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      if (!alive.current || !focused.current) {
        await recorder.stop();
        if (recorder.uri) remove(recorder.uri);
        return;
      }
      recorder.record();
      setStatus("Recording…");
    } catch {
      if (alive.current)
        setStatus(
          "Microphone unavailable. Try again after other audio apps have stopped.",
        );
    } finally {
      if (alive.current) setBusy(false);
    }
  };
  return (
    <Card>
      <T style={s.small}>
        Your recording stays on this device until you choose to upload. Unsent
        recordings are deleted when you leave this screen. No pronunciation
        assessment is performed.
      </T>
      <T accessibilityLiveRegion="polite">
        {state.isRecording
          ? `Recording · ${Math.floor(state.durationMillis / 1000)} seconds · stops at ${cap} seconds`
          : statusText}
      </T>
      {state.isRecording ? (
        <Button title="Stop recording" onPress={() => void stop()} />
      ) : (
        <Button
          title={uri ? "Record again" : "Start recording"}
          disabled={busy}
          onPress={() =>
            Alert.alert(
              "Record your French response?",
              "Microphone access lets you record and privately review your own voice.",
              [
                { text: "Cancel", style: "cancel" },
                { text: "Record", onPress: () => void start() },
              ],
            )
          }
        />
      )}
      {uri && (
        <>
          <Playback uri={uri} />
          <Button
            secondary
            title="Discard recording"
            onPress={() => {
              remove(uri);
              setUri(null);
              setConsent(false);
              setStatus("Recording discarded.");
            }}
          />
          {taskId ? (
            <>
              <View style={s.row}>
                <Switch
                  value={consent}
                  accessibilityLabel="Consent to save this recording privately to my Bonjour account"
                  onValueChange={setConsent}
                />
                <T style={{ flex: 1 }}>
                  Save this recording privately to my Bonjour account.
                </T>
              </View>
              <Button
                title={busy ? "Uploading…" : "Upload and save response"}
                disabled={!consent || busy || !session}
                onPress={() => {
                  setBusy(true);
                  setStatus("");
                  const scope = accountScope();
                  void (async () => {
                    const file = new File(uri);
                    if (file.size > 10485760)
                      throw Error(
                        "Recording exceeds 10 MB. Record a shorter response.",
                      );
                    const bytes = await file.bytes();
                    scope.assert();
                    await uploadRecording(
                      taskId,
                      bytes,
                      `${scope.owner}/${Crypto.randomUUID()}.m4a`,
                    );
                    scope.assert();
                    if (alive.current) {
                      setStatus("Saved privately · Unassessed.");
                      onSaved?.();
                    }
                  })()
                    .catch((e) => alive.current && setStatus(message(e)))
                    .finally(() => alive.current && setBusy(false));
                }}
              />
            </>
          ) : (
            <Button
              title="Finish self-review"
              onPress={() => {
                onReviewed?.();
                setStatus("Sample practice recorded on this device.");
              }}
            />
          )}
        </>
      )}
    </Card>
  );
}
