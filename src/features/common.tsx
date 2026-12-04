import React, { useState, useCallback } from "react";
import { View, Pressable, TextInput } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { T, Card, Button, c, s } from "../ui/theme";
import { useBonjour } from "../state";
import { useCloud } from "../cloud/CloudProvider";
import { useAuth } from "../auth/AuthProvider";
import { moduleUnlocked } from "../cloud/rules";
import { say, stopSpeech } from "../services/speech";
import type { Module } from "../cloud/models";
export const Input = (props: any) => (
  <TextInput
    placeholderTextColor={c.muted}
    {...props}
    style={[
      s.input,
      props.multiline && { minHeight: 200, textAlignVertical: "top" },
      props.style,
    ]}
  />
);
export function Notice() {
  const data = useCloud();
  return (
    <>
      {data.loading && <T style={s.small}>Syncing your learning space…</T>}
      {data.offline && (
        <Card style={{ backgroundColor: c.tip }}>
          <T>
            Offline. Previously loaded lessons and device drafts remain
            available. Connect to sync and submit.
          </T>
        </Card>
      )}
      {data.error && (
        <Card style={{ backgroundColor: c.wrong }}>
          <T accessibilityRole="alert">{data.error}</T>
          <Button
            secondary
            title="Retry synchronization"
            onPress={() => void data.refresh()}
          />
        </Card>
      )}
    </>
  );
}
export function Disclosure({ title, children }: any) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ minHeight: 44, justifyContent: "center" }}
      >
        <T style={{ color: c.green, fontFamily: "DMSans_700Bold" }}>
          {open ? "Hide" : "Show"} {title}
        </T>
      </Pressable>
      {open && children}
    </View>
  );
}
export function Speak({ text }: { text: string }) {
  const { state } = useBonjour(),
    [status, setStatus] = useState("");
  useFocusEffect(useCallback(() => () => stopSpeech(), []));
  return (
    <View style={{ gap: 8 }}>
      <Button
        secondary
        title="Listen in French"
        onPress={() => void say(text, state.audio, setStatus)}
      />
      <Button secondary title="Stop playback" onPress={stopSpeech} />
      <T style={s.small} accessibilityLiveRegion="polite">
        {status}
      </T>
    </View>
  );
}
export function ModuleCard({
  module: m,
  navigation,
  practice = false,
}: {
  module: Module;
  navigation: any;
  practice?: boolean;
}) {
  const data = useCloud(),
    { session } = useAuth();
  const user = session?.user.id ?? null;
  const open = moduleUnlocked(
    m.id,
    user,
    data.prerequisites,
    data.dashboard.progress,
  );
  const progress = data.dashboard.progress.find((p) => p.module_id === m.id),
    count = data.dashboard.studied.filter(
      (p) => p.bj_lessons?.module_id === m.id,
    ).length;
  return (
    <Card>
      <T
        style={{
          fontSize: 12,
          color: c.badgeText,
          fontFamily: "DMSans_700Bold",
        }}
      >
        MODULE {m.position} · {m.stage.toUpperCase()}
      </T>
      <T style={s.title}>{m.title}</T>
      <T style={s.small}>{m.description}</T>
      <T style={s.small}>
        About {m.estimated_minutes} min · {count}/4 lessons studied
      </T>
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Lessons studied"
        accessibilityValue={{ min: 0, max: 4, now: count }}
        style={{ height: 6, backgroundColor: c.track, borderRadius: 4 }}
      >
        <View
          style={{
            width: `${(count / 4) * 100}%`,
            height: 6,
            backgroundColor: c.fill,
            borderRadius: 4,
          }}
        />
      </View>
      {progress && (
        <T>
          Best quiz: {progress.best_score}/20 ·{" "}
          {progress.passed_at ? "Completed" : "Keep practicing"}
        </T>
      )}
      {!user ? (
        <Button
          title="Sign in to begin"
          onPress={() => navigation.navigate("Account")}
        />
      ) : !open ? (
        <>
          <T>
            Locked. Study the prerequisite module’s four lessons and pass its
            quiz with at least 16/20.
          </T>
          <Button
            secondary
            title="View prerequisite"
            onPress={() => {
              const prior = data.prerequisites.find(
                (p) => p.module_id === m.id,
              );
              if (prior)
                navigation.navigate("Module", { id: prior.prerequisite_id });
            }}
          />
        </>
      ) : (
        <Button
          title={
            practice
              ? "Quiz, writing & speaking"
              : progress?.passed_at
                ? "Review module"
                : count
                  ? "Continue module"
                  : "Start module"
          }
          onPress={() =>
            navigation.navigate(practice ? "ModulePractice" : "Module", {
              id: m.id,
            })
          }
        />
      )}
    </Card>
  );
}
export function Disclaimer() {
  return (
    <T style={s.small}>
      Original practice material. Not affiliated with official TEF or TCF
      providers.
    </T>
  );
}
