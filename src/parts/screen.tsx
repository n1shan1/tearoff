import { router } from "expo-router";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Press } from "./button";
import { Icon } from "./icon";
import { color, type } from "./theme";

/** A screen on the steel holder: what you read scrolls, and the one thing to do next stays under the thumb. */
export function Screen({ title, back, right, action, children }: { title: string; back?: string; right?: ReactNode; action?: ReactNode; children: ReactNode }) {
  const edge = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.all}>
      <View style={[styles.head, { paddingTop: edge.top + 8 }]}>
        {back && <Press accessibilityRole="button" accessibilityLabel={back} style={styles.back} onPress={() => (router.canGoBack() ? router.back() : router.replace("/today"))}><Icon name="back" /></Press>}
        <Text accessibilityRole="header" aria-level={1} style={[type.heading, styles.title]} numberOfLines={1}>{title}</Text>
        {right}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, { paddingBottom: action ? 24 : edge.bottom + 32 }]}>{children}</ScrollView>
      {action && <View style={[styles.action, { paddingBottom: edge.bottom + 14 }]}>{action}</View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, backgroundColor: color.steel },
  head: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingBottom: 8, minHeight: 60 },
  back: { width: 48, height: 48, marginLeft: -10, alignItems: "center", justifyContent: "center" },
  title: { flex: 1 },
  page: { paddingHorizontal: 14, paddingTop: 4, gap: 14 },
  action: { paddingHorizontal: 14, paddingTop: 12, gap: 8, backgroundColor: color.steel, borderTopWidth: 1, borderTopColor: color.steelLine },
});
