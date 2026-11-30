import React, { useState, useEffect, useRef } from "react";
import { Alert, AppState } from "react-native";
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
import { T, Button, Card, s } from "./ui/theme";
function Playback({ uri }: { uri: string }) {
  const player = useAudioPlayer(uri);
  const status = useAudioPlayerStatus(player);
  if (status.error)
    return (
      <T accessibilityLiveRegion="polite">
        Playback is unavailable. Try recording your response again.
      </T>
    );
  return (
    <Button
      secondary
      title={status.playing ? "Pause playback" : "Play my recording"}
      onPress={() => {
        if (status.playing) player.pause();
        else {
          if (status.didJustFinish) void player.seekTo(0);
          player.play();
        }
      }}
    />
  );
}
export function Recording({ onReviewed }: any) {
  const [uri, setUri] = useState<string | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const files = useRef<string[]>([]);
  const mounted = useRef(true);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, (event) => {
    if (mounted.current && (event.hasError || event.mediaServicesDidReset)) {
      setBusy(false);
      setMessage(
        "Recording was interrupted. Please record your response again.",
      );
      void setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    }
  });
  const status = useAudioRecorderState(recorder, 250);

  const remove = (path: string) => {
    try {
      const file = new File(path);
      if (file.exists) file.delete();
    } catch {}
  };
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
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
  const start = async () => {
    setBusy(true);
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!mounted.current) return;
      if (!permission.granted) {
        setMessage(
          "Microphone access was denied. Enable it in device settings, or practice aloud without recording.",
        );
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      if (uri) {
        remove(uri);
        setUri(null);
      }
      await recorder.prepareToRecordAsync();
      if (!mounted.current) {
        await recorder.stop();
        if (recorder.uri) remove(recorder.uri);
        await setAudioModeAsync({ allowsRecording: false });
        return;
      }
      recorder.record();
      setMessage("Recording. Stop when you’re ready to review.");
    } catch {
      setMessage(
        "Recording is unavailable or interrupted. You can still practice aloud.",
      );
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
    } finally {
      setBusy(false);
    }
  };
  const stop = async () => {
    setBusy(true);
    try {
      await recorder.stop();
      const path = recorder.uri;
      if (path) {
        files.current.push(path);
        setUri(path);
        setMessage("Ready for your self-review.");
      }
    } catch {
      setMessage("Recording was interrupted. Please try again.");
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => {});
      setBusy(false);
    }
  };
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next !== "active" && recorder.isRecording) {
        void stop();
      }
    });
    return () => subscription.remove();
  }, [recorder]);
  return (
    <Card>
      <T style={s.small}>
        Microphone access is used only for your own recording. Audio stays on
        this device and is deleted when you leave this screen. No AI analysis or
        uploads.
      </T>
      <T accessibilityLiveRegion="polite">
        {status.isRecording
          ? `Recording · ${Math.floor(status.durationMillis / 1000)} seconds`
          : message}
      </T>
      {status.isRecording ? (
        <Button
          title="Stop recording"
          disabled={busy}
          onPress={() => void stop()}
        />
      ) : (
        <Button
          title={uri ? "Record again" : "Record my response"}
          disabled={busy}
          onPress={() =>
            Alert.alert(
              "Record your French response?",
              "Bonjour needs microphone access for private playback and self-review.",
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
            title="Delete recording"
            onPress={() => {
              remove(uri);
              setUri(null);
              setMessage("Recording deleted.");
            }}
          />
          <T>
            Self-review: Did you answer the prompt? Were your ideas clear? What
            would you try differently?
          </T>
          <Button
            title="Save speaking self-review"
            onPress={() => {
              onReviewed();
              setMessage("Speaking practice saved. Every small step counts.");
            }}
          />
        </>
      )}
    </Card>
  );
}
