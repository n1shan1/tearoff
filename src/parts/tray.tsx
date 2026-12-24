import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useSignal, usePhone, usePractice } from "@/platform/day";
import { Press } from "./button";
import { Icon } from "./icon";
import { Sheet } from "./sheet";
import { color, type } from "./theme";
import { copies, heardAt, unsent } from "./words";

/** Where the copies lie until they are sent. Its color says it from two meters away: white for nothing, yellow for something. */
export function Tray() {
  const state = usePhone(), signal = useSignal(), practice = usePractice(), n = unsent(state), off = practice === false || signal.reach === "no", refused = state.copies.some((c) => c.state === "refused") || state.photos.some((p) => p.problem);
  const what = signal.signedOut ? "Sign in again to send them" : n ? `${copies(n)} on this phone` : "The office has everything";
  const why = signal.signedOut ? "The office doesn’t know this phone any more." : refused ? "The office couldn’t save one of them. Look at it here." : !n ? (off ? "No signal. You can go on working." : heardAt(state.heard)) : off ? "No signal. They go out by themselves when it’s back." : signal.uploading ? `Sending a photo, ${Math.round(signal.uploading.share * 100)}%` : "Sending…";
  return (
    <Press accessibilityRole="button" accessibilityHint="Shows the copies" onPress={() => router.push("/copies")}>
      <Sheet paper={signal.signedOut || refused ? color.pink : n ? color.yellow : color.white} inside={styles.tray}>
        <Icon name={off ? "noSignal" : "signal"} size={30} />
        <View style={styles.text}><Text style={type.strong}>{what}</Text><Text style={[type.small, styles.dark]}>{why}</Text></View>
        <Icon name="next" size={22} />
      </Sheet>
    </Press>
  );
}

const styles = StyleSheet.create({
  tray: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14 },
  text: { flex: 1 },
  dark: { color: color.ink },
});
