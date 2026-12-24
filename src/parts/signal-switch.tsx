import { StyleSheet, Text, View } from "react-native";
import { Press } from "./button";
import { Icon } from "./icon";
import { color, type } from "./theme";

export function SignalSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Press accessibilityRole="switch" accessibilityLabel="Signal" aria-checked={on} onPress={() => onChange(!on)} style={styles.row}>
      <Icon name={on ? "signal" : "noSignal"} size={34} />
      <Text style={[type.heading, styles.grow]}>{on ? "Signal" : "No signal"}</Text>
      <View style={[styles.track, on && styles.on]}><View style={[styles.thumb, on && styles.right]} /></View>
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 },
  grow: { flex: 1 },
  track: { width: 72, height: 40, borderRadius: 20, borderWidth: 2.500, borderColor: color.ink, padding: 4, justifyContent: "center" },
  on: { backgroundColor: color.ink },
  thumb: { width: 27, height: 27, borderRadius: 14, backgroundColor: color.ink },
  right: { backgroundColor: color.white, transform: [{ translateX: 32 }] },
});
