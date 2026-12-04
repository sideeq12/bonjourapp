import React, { useRef, useEffect } from "react";
import {
  Text,
  View,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { c } from "./tokens";
export { c, spacing } from "./tokens";
export function T({ children, heading = false, style, ...props }: any) {
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: heading ? "Manrope_700Bold" : "DMSans_400Regular",
          fontSize: 16,
          lineHeight: 25,
          color: c.ink,
        },
        heading && { fontSize: 28, lineHeight: 36, letterSpacing: -0.7 },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
  selected = false,
}: any) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        {
          backgroundColor: selected
            ? c.answerSelected
            : secondary
              ? c.surface
              : c.lime,
          borderColor: selected ? c.selectedBorder : c.border,
          opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <T
        style={{
          fontFamily: "DMSans_700Bold",
          textAlign: "center",
          color: c.onLime,
        }}
      >
        {title}
      </T>
    </Pressable>
  );
}
export function Card({ children, style }: any) {
  return <View style={[s.card, style]}>{children}</View>;
}
export function Page({ children, resetKey }: any) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [resetKey]);
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.page}
      >
        <View
          style={{ width: "100%", maxWidth: 680, alignSelf: "center", gap: 20 }}
        >
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Eyebrow({ children, light = false }: any) {
  return (
    <T
      style={{
        fontFamily: "DMSans_700Bold",
        fontSize: 12,
        letterSpacing: 1.5,
        color: light ? c.eyebrow : c.badgeText,
      }}
    >
      {children}
    </T>
  );
}
export function Bar({ value, total = 3, label }: any) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: total, now: value }}
      style={{
        height: 6,
        borderRadius: 4,
        backgroundColor: c.track,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          height: 6,
          width: `${(value / total) * 100}%`,
          backgroundColor: c.fill,
        }}
      />
    </View>
  );
}
export const s = StyleSheet.create({
  page: { padding: 20, paddingBottom: 40 },
  card: {
    backgroundColor: c.surface,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 12,
    padding: 20,
    gap: 12,
  },
  button: {
    minHeight: 50,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: "center",
  },
  input: {
    fontFamily: "DMSans_400Regular",
    fontSize: 18,
    color: c.ink,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.answerBorder,
    backgroundColor: c.surface,
    minHeight: 56,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  small: { fontSize: 14, lineHeight: 22, color: c.muted },
  title: { fontSize: 20, lineHeight: 28, fontFamily: "Manrope_700Bold" },
});
